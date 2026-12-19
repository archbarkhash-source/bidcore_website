// Enquiries: recorded in company_enquiries (see directory-schema.ts) and e-mailed to the company, with the sender as the reply address. The company's own
// address is never given to the sender here.
import "server-only";
import { db } from "@/lib/db";
import { ensureTables } from "@/lib/directory";
import { sendMail } from "@/lib/mail";
import { rateText } from "@/lib/company-profile-core";
import { senderPhoneForEnquiry, verificationOn } from "@/lib/contact-verify";
import { ENQUIRIES_PER_COMPANY_PER_DAY, ENQUIRIES_PER_MEMBER_PER_DAY, ENQUIRIES_PER_PAIR_PER_DAY, enquiryMail, type EnquiryInput } from "@/lib/enquiry-core";

export class EnquiryError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function sendEnquiry(userId: string, e: EnquiryInput, siteUrl: string, send: typeof sendMail = sendMail): Promise<void> {
  await ensureTables();
  const user = await db.user.findUnique({ where: { id: userId }, select: { name: true, email: true, phone: true, companyName: true } });
  if (!user) throw new EnquiryError(401, "Please sign in first.");
  const company = (await db.$queryRawUnsafe<{ key: string; name: string; email: string | null }[]>(`SELECT key, name, email FROM directory_companies WHERE slug = $1 AND listed = TRUE LIMIT 1`, e.slug))[0];
  if (!company) throw new EnquiryError(404, "This company is not listed.");
  if (company.key === `member:${userId}`) throw new EnquiryError(400, "This is your own company.");
  // A member who hides their address still receives enquiries, at the address they verified.
  const to = company.email ?? (company.key.startsWith("member:") ? (await db.user.findUnique({ where: { id: company.key.slice(7) }, select: { email: true } }))?.email : null);
  if (!to) throw new EnquiryError(409, "This company cannot receive enquiries yet.");

  let product: string | null = null;
  if (e.product_id) {
    const p = (await db.$queryRawUnsafe<{ name: string; rate: number | null; unit: string | null }[]>(`SELECT name, rate, unit FROM company_products WHERE id = $1 AND company_key = $2`, e.product_id, company.key))[0];
    if (!p) throw new EnquiryError(404, "That product or service is no longer listed.");
    product = `${p.name} (${rateText(p)})`;
  }

  // The limits are part of the insert, so a refused enquiry is neither stored nor sent.
  const since = `created_at > now() - interval '1 day'`;
  const saved = await db.$queryRawUnsafe<{ id: number }[]>(
    `INSERT INTO company_enquiries (company_key, member_id, product_name, quantity, message)
     SELECT $1, $2, $3, $4, $5
      WHERE (SELECT COUNT(*) FROM company_enquiries WHERE member_id = $2 AND ${since}) < ${ENQUIRIES_PER_MEMBER_PER_DAY}
        AND (SELECT COUNT(*) FROM company_enquiries WHERE member_id = $2 AND company_key = $1 AND ${since}) < ${ENQUIRIES_PER_PAIR_PER_DAY}
        AND (SELECT COUNT(*) FROM company_enquiries WHERE company_key = $1 AND ${since}) < ${ENQUIRIES_PER_COMPANY_PER_DAY}
     RETURNING id`,
    company.key,
    userId,
    product,
    e.quantity,
    e.message,
  );
  if (!saved.length) throw new EnquiryError(429, "You have reached today's limit for enquiries. Please try again tomorrow.");

  try {
    const mail = enquiryMail({
      company: company.name,
      profileUrl: `${siteUrl}/contractor/${e.slug}`,
      product,
      quantity: e.quantity,
      message: e.message,
      // the sender's e-mail was verified at sign-up; the mobile is passed on only when the sender verified it (with contact verification on)
      from: { name: user.name, companyName: user.companyName, email: user.email, phone: await senderPhoneForEnquiry(userId, user.phone) },
    });
    await send({ to, replyTo: user.email, ...mail });
  } catch {
    await db.$executeRawUnsafe(`DELETE FROM company_enquiries WHERE id = $1`, saved[0].id); // nothing was delivered, so nothing is kept or counted
    throw new EnquiryError(502, "The enquiry could not be emailed right now. Please try again.");
  }
}

export interface ReceivedEnquiry {
  id: number;
  product_name: string | null;
  quantity: string | null;
  message: string;
  created_at: Date;
  name: string | null;
  company: string | null;
  email: string | null;
  phone: string | null;
}

/** The latest enquiries sent to one company, for its owner. Empty when none or they cannot be read. */
export async function receivedEnquiries(companyKey: string): Promise<ReceivedEnquiry[]> {
  try {
    await ensureTables();
    const rows = await db.$queryRawUnsafe<(ReceivedEnquiry & { member_id: string | null })[]>(
      `SELECT q.id, q.member_id, q.product_name, q.quantity, q.message, q.created_at, u.name, u."companyName" AS company, u.email, u.phone
         FROM company_enquiries q LEFT JOIN users u ON u.id = q.member_id
        WHERE q.company_key = $1 ORDER BY q.created_at DESC LIMIT 20`,
      companyKey,
    );
    // with contact verification on, a sender's mobile is shown only if the sender verified it
    const phones = new Map<string, string | null>();
    return await Promise.all(
      rows.map(async ({ member_id, ...r }) => {
        if (!member_id || !verificationOn()) return r;
        if (!phones.has(member_id)) phones.set(member_id, await senderPhoneForEnquiry(member_id, r.phone));
        return { ...r, phone: phones.get(member_id) ?? null };
      }),
    );
  } catch {
    return [];
  }
}
