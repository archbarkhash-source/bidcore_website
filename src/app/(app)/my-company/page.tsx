import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import MyCompanyView from "@/components/MyCompanyView";
import { db } from "@/lib/db";
import { memberDirectorySlug } from "@/lib/directory";
import { receivedEnquiries } from "@/lib/enquiry";
import { readContactChoice, readMemberContact } from "@/lib/member-contact";
import { isProfileStep, safeContinue } from "@/lib/profile-steps";
import { SESSION_COOKIE, readSessionUserId } from "@/lib/session";
import { verificationOn } from "@/lib/contact-verify";

export const dynamic = "force-dynamic";

// The signed-in member's own saved company. A visitor, or a member who has not added one, goes to the Add company form.
export default async function MyCompanyPage({ searchParams }: { searchParams: Promise<{ step?: string; setup?: string; continue?: string }> }) {
  const { step, setup, continue: rawContinue } = await searchParams;
  const userId = readSessionUserId((await cookies()).get(SESSION_COOKIE)?.value);
  const company = userId ? await db.memberCompany.findUnique({ where: { userId } }) : null;
  if (!userId || !company) redirect("/add-company");

  return (
    <MyCompanyView
      company={company}
      contact={await readMemberContact(userId)}
      user={await db.user.findUnique({ where: { id: userId }, select: { phone: true, email: true } })}
      choice={await readContactChoice(userId)}
      slug={await memberDirectorySlug(userId)}
      enquiries={await receivedEnquiries(`member:${userId}`)}
      step={isProfileStep(step) ? step : undefined}
      guided={setup === "1"}
      continueTo={safeContinue(rawContinue)}
      contactsOn={verificationOn()}
    />
  );
}
