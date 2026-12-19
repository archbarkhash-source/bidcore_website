import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import AccessForm from "@/components/AccessForm";
import StartTrialCard from "@/components/StartTrialCard";
import SignInForm, { type SignUpIntent } from "@/components/SignInForm";
import { TENDER_CONNECT_DEMO, type ProductKey } from "@/lib/app-links";
import { DESKTOP_PAUSED } from "@/lib/software";
import { WEB_APP_OPEN } from "@/lib/app-host";
import { db } from "@/lib/db";
import { inviterOf } from "@/lib/invites";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";

const COPY: Record<SignUpIntent, { title: string; body: React.ReactNode }> = {
  company: {
    title: "Join Free",
    body: (
      <>
        Free, with no payment. Verify your email with a one-time code to sign up, then add your company to the Bidcore directory. You can discover companies today, and
        qualify for{" "}
        <Link href="/bid-board" className="text-brand-accent hover:underline">
          Bid Board
        </Link>{" "}
        as it rolls out.
      </>
    ),
  },
  contacts: {
    title: "Add Your Details to View Contacts",
    body: (
      <>
        Free, with no payment and no credit card. Add your contact details and verify your email
        with a one-time code to see contact details across the Bidcore directory.
      </>
    ),
  },
  tender: {
    title: "Sign Up Free",
    body: (
      <>
        Verify your email with a one-time code to create your Bidcore account. It is free, with no credit card. You can then add your company
        information to the Bidcore directory and view contact details across it.
      </>
    ),
  },
};

// New members come to Tender Connect on the web: no desktop software and no demo request here.
const PUBLISH_COPY = {
  title: "Invite Contractors to Your Tender",
  body: (
    <>
      Verify your email to create your free Bidcore account. Then create your tender in Tender Connect on the web, invite contractors from the Bidcore directory and receive their
      quotes there.
    </>
  ),
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ intent?: string; company?: string; product?: string; next?: string; ref?: string; platform?: string }>;
}) {
  const { intent: rawIntent, company, product: rawProduct, next: appNext, ref, platform: rawPlatform } = await searchParams;
  const inviter = await inviterOf(ref); // a link from a member's invitation: say who invited, and remember it when the person joins
  const PRODUCT_KEYS: ProductKey[] = ["tender-connect", "tender-management", "project-management", "procurement", "site-management", "all-in-one"];
  // Every product's Sign Up lands here first; an old ?intent=tender link means Tender Connect.
  const product = PRODUCT_KEYS.find((k) => k === rawProduct) ?? (rawIntent === "tender" || rawIntent === "publish" ? "tender-connect" : undefined);
  const intent: SignUpIntent = product ? "tender" : rawIntent === "contacts" ? "contacts" : "company";
  const publish = rawIntent === "publish";
  const { title, body } = publish ? PUBLISH_COPY : COPY[intent];
  const explicitNext = appNext?.startsWith("/") && !appNext.startsWith("//") ? appNext : undefined;
  // After verifying, the person stays on this website: an explicit page, the tender-invite page when they came for a named company, else Add company info.
  const next = explicitNext ?? (intent === "tender" && company ? `/send-tender-invite?company=${encodeURIComponent(company)}` : undefined);

  // The plain "Join Free" visit (no product, no publishing, no contacts-only sign-up) is the same page as Sign In: the email first, the sign-up details only when it is new.
  if (intent === "company" && !publish) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <h1 className="text-2xl font-bold text-brand-navy sm:text-3xl">Sign In or Join Free</h1>
        <p className="mt-2 text-slate-600">
          Enter your email and we&apos;ll send you a one-time code. If you are new to Bidcore, we&apos;ll ask a few details to create your free account, then you can add your company to the
          directory.
        </p>
        <div className="mt-8">
          <AccessForm next={explicitNext ?? "/contractors"} joinNext={explicitNext} />
        </div>
        <p className="mt-6 text-sm text-slate-500">
          Just here to browse?{" "}
          <Link href="/sign-in?intent=contacts" className="font-medium text-brand-accent hover:underline">
            Add your details to view contacts
          </Link>
        </p>
      </div>
    );
  }

  // Tender Connect comes in two separate ways: on the web (sign up here) and as desktop software. Each is shown on its own, never mixed.
  const isTenderConnect = product === "tender-connect";
  // Desktop is the first tab. It is also the default while the web version is switched off (the Web tab then only says "Coming soon").
  const desktop = !DESKTOP_PAUSED && isTenderConnect && (rawPlatform === "desktop" || (rawPlatform !== "web" && !WEB_APP_OPEN));
  const GET_IT = "/products/tender-connect#get-it"; // the Download and Request a demo section of the Tender Connect page
  const switchHref = (platform: "web" | "desktop") => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ intent: rawIntent, company, product: rawProduct, next: appNext, ref })) if (v) q.set(k, v);
    q.set("platform", platform);
    return `/sign-in${q.size ? `?${q}` : ""}`;
  };
  const tab = (active: boolean) =>
    `rounded-md px-4 py-1.5 text-sm font-medium ${active ? "bg-white text-brand-navy shadow-sm" : "text-slate-600 hover:text-brand-navy"}`;

  const tabs = isTenderConnect && !DESKTOP_PAUSED ? (
    <div className="mb-6 inline-flex gap-1 rounded-lg bg-slate-100 p-1" role="tablist" aria-label="Tender Connect on the web or on the desktop">
      <Link href={switchHref("desktop")} role="tab" aria-selected={desktop} className={tab(desktop)}>
        Desktop
      </Link>
      <Link href={switchHref("web")} role="tab" aria-selected={!desktop} className={tab(!desktop)}>
        Web
      </Link>
    </div>
  ) : null;

  // Tender Connect for Desktop, already signed in: no sign-up form, straight to the Download and Request a demo section of the product page.
  if (desktop) {
    const signedInUserId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
    if (signedInUserId) redirect(explicitNext ?? GET_IT);
  }

  // The web version is switched off for now: the Web tab says so (the Desktop tab works as before)
  if (isTenderConnect && !desktop && !WEB_APP_OPEN) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        {tabs}
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-600">Coming soon</p>
        <h1 className="mt-2 text-2xl font-bold text-brand-navy sm:text-3xl">Tender Connect on the web is coming soon</h1>
        <p className="mt-2 text-slate-600">Tender Connect is not open yet, so there is nothing to sign up for. Meanwhile you can browse tenders, search for contractors and list your business, all free.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/products/tender-connect" className="inline-block rounded-md bg-brand-accent px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">About Tender Connect</Link>
          <Link href="/sign-in" className="inline-block rounded-md border border-slate-300 px-5 py-2.5 text-sm font-semibold text-brand-navy hover:border-slate-400">Join the network free</Link>
        </div>
      </div>
    );
  }

  // Already signed in: no sign-up form. Tender Connect on the web: start the free trial on this account (or go straight to the workspace if it has started).
  if (isTenderConnect && !desktop) {
    const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
    const member = userId ? await db.user.findUnique({ where: { id: userId }, select: { name: true, tenderTrialStartedAt: true } }).catch(() => null) : null;
    if (member?.tenderTrialStartedAt) redirect(explicitNext ?? "/workspace");
    const hasCompany = member && userId ? Boolean(await db.memberCompany.findUnique({ where: { userId }, select: { userId: true } }).catch(() => null)) : false;
    if (member && !hasCompany) {
      // the company profile comes first: it is required to start the free trial
      const back = `/sign-in?product=tender-connect${explicitNext ? `&next=${encodeURIComponent(explicitNext)}` : ""}`;
      return (
        <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
          {tabs}
          <h1 className="text-2xl font-bold text-brand-navy sm:text-3xl">Add your company profile</h1>
          <p className="mt-2 text-slate-600">
            You are signed in{member.name ? ` as ${member.name}` : ""}. Your Tender Connect free trial starts as soon as your company profile is added. It takes a few minutes, and it is how the contractors you invite
            know who you are.
          </p>
          <div className="mt-6">
            <Link href={`/add-company?continue=${encodeURIComponent(back)}`} className="inline-block rounded-md bg-brand-accent px-6 py-2.5 text-sm font-semibold text-white hover:opacity-90">
              Add company profile
            </Link>
          </div>
        </div>
      );
    }
    if (member) {
      return (
        <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
          {tabs}
          <h1 className="text-2xl font-bold text-brand-navy sm:text-3xl">Start your Tender Connect free trial</h1>
          <p className="mt-2 text-slate-600">
            You are signed in{member.name ? ` as ${member.name}` : ""}. Your company profile is added. Start a 30-day free trial of Tender Connect on the web, with no credit card.
          </p>
          <div className="mt-6">
            <StartTrialCard next={explicitNext ?? "/workspace"} />
          </div>
        </div>
      );
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
      {tabs}
      {desktop ? (
        <>
          <h1 className="text-2xl font-bold text-brand-navy sm:text-3xl">Tender Connect for Desktop</h1>
          <p className="mt-2 text-slate-600">
            Tender Connect Desktop is software you install on your Windows computer. Create your free account to download it: <strong>30-day free trial, no credit card.</strong>
          </p>
          <div className="mt-8">
            <SignInForm intent="tender" next={explicitNext ?? GET_IT} product="tender-connect" desktop inviteCode={inviter ? ref : undefined} />
          </div>
          <p className="mt-6 text-sm text-slate-500">
            Already have an account?{" "}
            <Link href={`/login?next=${encodeURIComponent(explicitNext ?? GET_IT)}`} className="font-medium text-brand-accent hover:underline">
              Sign in
            </Link>
            . Prefer to see it first?{" "}
            <Link href={TENDER_CONNECT_DEMO} className="font-medium text-brand-accent hover:underline">
              Request a demo
            </Link>
            .
          </p>
        </>
      ) : (
        <>
      <h1 className="text-2xl font-bold text-brand-navy sm:text-3xl">{title}</h1>
      {inviter && (
        <p className="mt-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
          <strong>{inviter.name}</strong>{inviter.company ? ` of ${inviter.company}` : ""} invited you to Tender Connect.
        </p>
      )}
      <p className="mt-2 text-slate-600">{body}</p>

      <div className="mt-8">
        <SignInForm intent={intent} next={next} product={product} publish={publish} inviteCode={inviter ? ref : undefined} appNext={appNext?.startsWith("/") ? appNext : undefined} />
      </div>

      <p className="mt-6 text-sm text-slate-500">
        Already a member?{" "}
        <Link href={isTenderConnect ? `/login?next=${encodeURIComponent(explicitNext ?? "/workspace")}` : "/login"} className="font-medium text-brand-accent hover:underline">
          Sign in
        </Link>
      </p>

      {intent === "company" ? (
        <p className="mt-3 text-sm text-slate-500">
          Just here to browse?{" "}
          <Link href="/sign-in?intent=contacts" className="font-medium text-brand-accent hover:underline">
            Add your details to view contacts
          </Link>
        </p>
      ) : (
        <p className="mt-3 text-sm text-slate-500">
          Have a company to list instead?{" "}
          <Link href="/sign-in" className="font-medium text-brand-accent hover:underline">
            Add your company details
          </Link>
        </p>
      )}
        </>
      )}
    </div>
  );
}
