import "server-only";
// The permanent company account behind installed programs. A licence (or a trial) is only the right to use a program; tenders, invitations, quotations,
// messages and files belong to the ACCOUNT, so a renewal, a trial that becomes paid or a further licence of the same installation keeps its history.
// A licence joins an existing account by itself only when it is activated from the same installation (same computer code AND the program's private install id)
// and the earlier use was a trial or names the same company. Anything else is the owner's decision (npm run software -- link).
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import type { Caller } from "@/lib/software-gateway";
import { mayInherit } from "@/lib/tc-core";

export interface CompanyCaller extends Caller {
  accountId: string;
  tenants: string[]; // every licence / trial of this company account
}

async function accountOfTenant(tenantId: string): Promise<string | null> {
  const r = await db.$queryRawUnsafe<{ account_id: string }[]>(`SELECT account_id::text FROM tc_account_tenants WHERE tenant_id = $1`, tenantId);
  return r[0]?.account_id ?? null;
}

async function openAccount(c: Caller): Promise<string> {
  let earlier: { tenant_id: string; licensee: string | null }[] = [];
  if (c.installId && !c.trial) {
    earlier = (
      await db.$queryRawUnsafe<{ tenant_id: string; licensee: string | null }[]>(
        `SELECT DISTINCT COALESCE(tenant_id, CASE WHEN licence_id LIKE 'trial:%' THEN licence_id ELSE 'lic:' || licence_id END) AS tenant_id, licensee
           FROM software_activations WHERE install_id = $1 AND machine = $2 AND licence_id <> $3`,
        c.installId,
        c.machine,
        c.licenceId,
      )
    ).filter((e) => e.tenant_id !== c.tenantId && mayInherit({ tenantId: e.tenant_id, licensee: e.licensee }, { trial: c.trial, licensee: c.licensee }));
  }
  let accountId: string | null = null;
  for (const e of earlier) accountId ??= await accountOfTenant(e.tenant_id);
  if (!accountId) {
    accountId = randomUUID();
    await db.$executeRawUnsafe(`INSERT INTO tc_accounts (id, name) VALUES ($1::uuid, $2)`, accountId, c.licensee);
  }
  const add = (tenant: string, how: string) =>
    db.$executeRawUnsafe(`INSERT INTO tc_account_tenants (tenant_id, account_id, linked_by) VALUES ($1, $2::uuid, $3) ON CONFLICT (tenant_id) DO NOTHING`, tenant, accountId, how);
  for (const e of earlier) await add(e.tenant_id, e.tenant_id.startsWith("trial:") ? "trial_of_same_installation" : "same_installation");
  await add(c.tenantId, earlier.length ? "same_installation" : "first_use");
  return (await accountOfTenant(c.tenantId))!; // two requests at the same moment: the first mapping wins
}

export async function accountFor(c: Caller): Promise<CompanyCaller> {
  const accountId = (await accountOfTenant(c.tenantId)) ?? (await openAccount(c));
  const t = await db.$queryRawUnsafe<{ tenant_id: string }[]>(`SELECT tenant_id FROM tc_account_tenants WHERE account_id = $1::uuid ORDER BY tenant_id`, accountId);
  const tenants = t.map((x) => x.tenant_id);
  // tenders saved before accounts existed get their owner; nothing else about them changes
  await db.$executeRawUnsafe(`UPDATE tc_tenders SET account_id = $1::uuid WHERE account_id IS NULL AND tenant_id = ANY($2::text[])`, accountId, tenants);
  return { ...c, accountId, tenants };
}
