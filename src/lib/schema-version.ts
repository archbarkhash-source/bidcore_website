// Creates a group of tables once per version of its SQL, not once per server start. Each statement is idempotent, but running dozens of them (some take table locks) at every
// cold start of a serverless instance costs seconds before the first page can answer. Here a single query reads the stored fingerprint of the group's SQL; only when it differs
// (a new deployment changed the SQL) are the statements run and the fingerprint saved. The statements stay the single source of truth, so a changed statement is picked up.
import "server-only";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";

const running = new Map<string, Promise<void>>();
let stampTable: Promise<void> | null = null;

export function ensureSchema(name: string, statements: string[]): Promise<void> {
  const print = createHash("sha1").update(statements.join("\n;\n")).digest("hex");
  const id = `${name}:${print}`;
  const have = running.get(id);
  if (have) return have;
  const job = (async () => {
    try {
      stampTable ??= db.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS schema_versions (name TEXT PRIMARY KEY, print TEXT NOT NULL, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`).then(() => undefined);
      await stampTable;
      const row = await db.$queryRawUnsafe<{ print: string }[]>(`SELECT print FROM schema_versions WHERE name = $1`, name);
      if (row[0]?.print === print) return; // this version is already in the database
      for (const sql of statements) await db.$executeRawUnsafe(sql);
      await db.$executeRawUnsafe(`INSERT INTO schema_versions (name, print) VALUES ($1, $2) ON CONFLICT (name) DO UPDATE SET print = EXCLUDED.print, applied_at = now()`, name, print);
    } catch (e) {
      running.delete(id); // try again on the next call
      stampTable = null;
      throw e;
    }
  })();
  running.set(id, job);
  return job;
}
