import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { COMPANY_TYPES, STATES, normaliseCompanyType } from "@/lib/data";
import { COUNTRIES } from "@/lib/roles";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";
import { payloadFor, pushContractor } from "@/lib/contractor-sync";
import { memberDirectorySlug, memberPincode, setMemberDirectoryContact, syncMemberDirectory } from "@/lib/directory";
import { cleanPincode } from "@/lib/pincode-core";
import { readOfficeAddress, saveOfficeAddress } from "@/lib/company-profile";
import { directoryTypeFor, shownContact } from "@/lib/directory-core";
import { readContactChoice, readMemberContact, saveContactChoice, saveMemberContact } from "@/lib/member-contact";
import { readMemberIdentifiers, saveMemberIdentifiers } from "@/lib/member-identifiers";
import { parseMemberIdentifiers } from "@/lib/ni-identity-core";
import { ensurePrimary, mayPublishCompany, needsPrimaryVerification, ownContactFor, verificationOn } from "@/lib/contact-verify";

export const dynamic = "force-dynamic";

async function currentUser() {
  const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
  return userId ? db.user.findUnique({ where: { id: userId } }) : null;
}

// The signed-in member's company card (what they added, else what they gave when they signed up).
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  const saved = await db.memberCompany.findUnique({ where: { userId: user.id } }).catch(() => null);
  const contact = (await readMemberContact(user.id)) ?? { contactName: null, designation: null, country: null };
  const identifiers = await readMemberIdentifiers(user.id);   // the member's own optional CIN / GSTIN, shown to them only
  return NextResponse.json({
    contact,
    contactChoice: await readContactChoice(user.id),
    identifiers,
    pincode: await memberPincode(user.id),
    address: await readOfficeAddress(`member:${user.id}`),
    company: saved ?? {
      companyName: user.companyName,
      companyType: null,
      state: null,
      city: user.city,
      trades: [],
      website: null,
      about: null,
      listed: true,
    },
    saved: !!saved,
    contactVerification: verificationOn(),
  });
}

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// Save the card in this site's database, list it in the contractor directory (when it is a contractor type), and copy it to BidcoreAI only when a backend is configured.
export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const companyName = clean(body.companyName, 300);
  // A type that no longer exists is saved as Specialty Contractor, with the trade it named as a specialty.
  const kind = normaliseCompanyType(clean(body.companyType, 100) || null);
  const companyType = kind.type;
  const country = COUNTRIES.some((c) => c.code === body.country) ? (body.country as string) : "IN";   // India unless another country is chosen
  const state = clean(body.state, 100) || null;
  const city = clean(body.city, 120) || null;
  const about = clean(body.about, 4000) || null;
  // The PIN code of the company's address: required for an Indian company, and refused when it is not 6 digits.
  const typedPin = clean(body.pincode, 12);
  const pincode = country === "IN" && typedPin ? cleanPincode(typedPin) : null;
  if (country === "IN" && !pincode) return NextResponse.json({ error: "Enter the 6-digit PIN code, for example 400001.", field: "pincode" }, { status: 400 });
  if (!about) return NextResponse.json({ error: "Write a few lines about your company.", field: "about" }, { status: 400 });
  if (!clean(body.address, 300)) return NextResponse.json({ error: "Enter your company address.", field: "address" }, { status: 400 });
  let website = clean(body.website, 300) || null;
  const trades = (Array.isArray(body.trades) ? body.trades : [])
    .map((t) => clean(t, 60))
    .filter(Boolean);
  if (kind.specialty && !trades.some((t) => t.toLowerCase() === kind.specialty!.toLowerCase())) trades.unshift(kind.specialty);
  trades.splice(15);
  const wantsListed = body.listed !== false;
  // The point of contact for tender invites. Their e-mail and mobile are the member's own; the e-mail is verified by a one-time code, the mobile is not.
  const contactName = clean(body.contactName, 120) || null;
  const designation = clean(body.designation, 100) || null;

  const ids = parseMemberIdentifiers({ cin: body.cin, gstin: body.gstin });   // optional; a value in the wrong format is refused
  if (ids.error) return NextResponse.json({ error: ids.error.message, field: ids.error.field }, { status: 400 });
  if (!companyName) return NextResponse.json({ error: "Enter your company name.", field: "companyName" }, { status: 400 });
  // A NEW company (saved after contact verification began) needs a named contact with a designation, and is published only once that contact's e-mail and mobile are verified.
  // Until then it is saved as a draft. A company saved earlier is left as it is.
  const newCompany = await needsPrimaryVerification(user.id);
  if (newCompany && !contactName) return NextResponse.json({ error: "Enter the contact person's full name.", field: "contactName" }, { status: 400 });
  if (newCompany && !designation) return NextResponse.json({ error: "Enter the contact person's designation.", field: "designation" }, { status: 400 });
  const needsVerification = wantsListed && newCompany && !(await mayPublishCompany(user.id));
  const listed = wantsListed && !needsVerification;
  if (companyType && !COMPANY_TYPES.includes(companyType as (typeof COMPANY_TYPES)[number]))
    return NextResponse.json({ error: "Choose a company type from the list.", field: "companyType" }, { status: 400 });
  if (country === "IN" && state && !STATES.some((s) => s.name === state)) return NextResponse.json({ error: "Choose a state from the list.", field: "state" }, { status: 400 });
  if (website) {
    if (!/^https?:\/\//i.test(website)) website = `https://${website}`;
    try {
      new URL(website);
    } catch {
      return NextResponse.json({ error: "Enter a valid website address.", field: "website" }, { status: 400 });
    }
  }

  let saved;
  try {
    saved = await db.memberCompany.upsert({
      where: { userId: user.id },
      create: { userId: user.id, companyName, companyType, state, city, trades, website, about, listed },
      update: { companyName, companyType, state, city, trades, website, about, listed },
    });
  } catch {
    return NextResponse.json({ error: "Your company details could not be saved right now. Please try again shortly." }, { status: 503 });
  }

  // the company's address (shown on its public page)
  await saveOfficeAddress(`member:${user.id}`, clean(body.address, 300));
  await saveMemberContact(user.id, { contactName, designation, country });
  if (newCompany && contactName && designation) await ensurePrimary(user.id, contactName, designation);
  await saveMemberIdentifiers(user.id, { cin: ids.cin, gstin: ids.gstin });
  const stored = await readContactChoice(user.id);
  const choice = {
    showPhone: typeof body.showPhone === "boolean" ? body.showPhone : stored.showPhone,
    showEmail: typeof body.showEmail === "boolean" ? body.showEmail : stored.showEmail,
    showName: typeof body.showName === "boolean" ? body.showName : stored.showName,
  };
  await saveContactChoice(user.id, choice);
  const own = await ownContactFor(user, { contactName, designation });   // only what is verified, when this company's contact is verified by code
  const listedInDirectory = await syncMemberDirectory(user.id, { companyName, companyType, city, state, trades, website, listed, country, pincode, ...shownContact(own, choice) });
  const slug = await memberDirectorySlug(user.id);
  if (slug) revalidatePath(`/contractor/${slug}`);
  const synced = await pushContractor({
    ...payloadFor({ id: user.id, email: user.email, companyName, role: companyType ?? user.role, city, name: contactName ?? user.name, phone: user.phone }),
    contact_designation: designation,
    state,
    trades,
    website,
    about,
    listed,
  });
  return NextResponse.json({ ok: true, synced, listedInDirectory, company: saved, needsVerification, contactsUrl: needsVerification ? "/my-contacts" : undefined });
}

// Publish the member's saved company to the directory, or take it off. Nothing else about the company changes.
async function setListed(user: NonNullable<Awaited<ReturnType<typeof currentUser>>>, listed: boolean) {
  const card = await db.memberCompany.findUnique({ where: { userId: user.id } });
  if (!card) return NextResponse.json({ error: "Add your company details first." }, { status: 404 });
  if (listed && !directoryTypeFor(card.companyType)) return NextResponse.json({ error: "Choose a company type first: open Edit details." }, { status: 400 });
  if (listed && !(await mayPublishCompany(user.id))) return NextResponse.json({ error: "Verify your contact person's e-mail and mobile number first (My contacts), then publish.", needsVerification: true, contactsUrl: "/my-contacts" }, { status: 403 });
  const before = await memberDirectorySlug(user.id);
  await db.memberCompany.update({ where: { userId: user.id }, data: { listed } });
  const { companyName, companyType, city, state, trades, website } = card;
  const person = await readMemberContact(user.id);
  const own = await ownContactFor(user, { contactName: person?.contactName ?? null, designation: person?.designation ?? null });
  const published = await syncMemberDirectory(user.id, { companyName, companyType, city, state, trades, website, listed, country: person?.country ?? "IN", ...shownContact(own, await readContactChoice(user.id)) });
  const slug = await memberDirectorySlug(user.id);
  if (published !== listed || Boolean(slug) !== listed) return NextResponse.json({ error: "This could not be changed right now. Please try again." }, { status: 503 });
  const path = slug ?? before;
  if (path) revalidatePath(`/contractor/${path}`);
  return NextResponse.json({ ok: true });
}

// The switches on My Company: { listed } publishes or unpublishes the company; { showPhone, showEmail, showName } shows or hides the member's own contact.
export async function PATCH(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (typeof body?.listed === "boolean") return setListed(user, body.listed);
  if (typeof body?.showPhone !== "boolean" || typeof body?.showEmail !== "boolean") return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const showName = typeof body.showName === "boolean" ? body.showName : (await readContactChoice(user.id)).showName;
  const choice = { showPhone: body.showPhone, showEmail: body.showEmail, showName };
  const saved = await saveContactChoice(user.id, choice);
  const person = await readMemberContact(user.id);
  const own = await ownContactFor(user, { contactName: person?.contactName ?? null, designation: person?.designation ?? null });
  const listing = saved ? await setMemberDirectoryContact(user.id, shownContact(own, choice)) : null;
  if (!listing?.ok) return NextResponse.json({ error: "Your choice could not be saved right now. Please try again." }, { status: 503 });
  if (listing.slug) revalidatePath(`/contractor/${listing.slug}`);
  return NextResponse.json({ ok: true });
}
