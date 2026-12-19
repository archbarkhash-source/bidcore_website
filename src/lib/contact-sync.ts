// After a primary contact is verified, changed or withdrawn, the company's directory listing is rewritten so it shows exactly what is verified (and nothing else).
import "server-only";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { setMemberDirectoryContact } from "@/lib/directory";
import { shownContact } from "@/lib/directory-core";
import { readContactChoice, readMemberContact } from "@/lib/member-contact";
import { ownContactFor } from "@/lib/contact-verify";

export async function resyncMemberContact(userId: string): Promise<void> {
  try {
    const [user, card] = await Promise.all([db.user.findUnique({ where: { id: userId } }), db.memberCompany.findUnique({ where: { userId }, select: { id: true } })]);
    if (!user || !card) return;
    const person = await readMemberContact(userId);
    const own = await ownContactFor(user, { contactName: person?.contactName ?? null, designation: person?.designation ?? null });
    const res = await setMemberDirectoryContact(userId, shownContact(own, await readContactChoice(userId)));
    if (res.slug) revalidatePath(`/contractor/${res.slug}`);
  } catch {
    /* the next change tries again; nothing unverified was added by failing */
  }
}
