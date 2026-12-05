// Tables / columns of the Network Intelligence gateway. Idempotent, created on first use together with the other software tables; NOT in prisma/schema.prisma on purpose.
// Step 1 only needs the licence features stored on each activation. Identity, project and sync tables arrive with their own steps.
export const NI_SCHEMA_SQL: string[] = [`ALTER TABLE software_activations ADD COLUMN IF NOT EXISTS features TEXT[]`];
