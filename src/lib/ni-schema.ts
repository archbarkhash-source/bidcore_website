// Tables / columns of the Network Intelligence gateway. Idempotent, created on first use together with the other software tables; NOT in prisma/schema.prisma on purpose.
// Step 1: the licence features stored on each activation. Step 2: the canonical company identity (a MAPPING over the existing company records, never a second profile).
export const NI_SCHEMA_SQL: string[] = [
  `ALTER TABLE software_activations ADD COLUMN IF NOT EXISTS features TEXT[]`,

  // one row per LEGAL company; origin_* = how it first came to Bidcore, registration_* = how it later registered (kept apart on purpose)
  `CREATE TABLE IF NOT EXISTS ni_identity (
     id                  TEXT PRIMARY KEY,
     legal_name          TEXT NOT NULL,
     state               TEXT,
     status              TEXT NOT NULL DEFAULT 'active',
     merged_into         TEXT,
     origin_source       TEXT NOT NULL,
     origin_ref          TEXT,
     origin_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
     registration_source TEXT,
     registered_at       TIMESTAMPTZ,
     created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
     updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  // CIN / GSTIN / PAN belong to exactly one identity; a domain may be shared (groups, subsidiaries), so it is not unique
  `CREATE TABLE IF NOT EXISTS ni_identity_identifier (
     id          BIGSERIAL PRIMARY KEY,
     identity_id TEXT NOT NULL REFERENCES ni_identity(id),
     kind        TEXT NOT NULL,
     value       TEXT NOT NULL,
     verified    BOOLEAN NOT NULL DEFAULT FALSE,
     source      TEXT,
     observed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     UNIQUE (identity_id, kind, value)
   )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS ni_identity_identifier_registered ON ni_identity_identifier (kind, value) WHERE kind IN ('cin', 'gstin', 'pan')`,
  `CREATE TABLE IF NOT EXISTS ni_identity_name (
     id          BIGSERIAL PRIMARY KEY,
     identity_id TEXT NOT NULL REFERENCES ni_identity(id),
     name        TEXT NOT NULL,
     normalized  TEXT NOT NULL,
     kind        TEXT NOT NULL,
     source      TEXT,
     observed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     UNIQUE (identity_id, normalized, kind)
   )`,
  // a pointer from an existing record to an identity; proposed -> confirmed | rejected, confirmed -> reversed. Nothing here copies the record's profile.
  `CREATE TABLE IF NOT EXISTS ni_identity_link (
     id            TEXT PRIMARY KEY,
     identity_id   TEXT NOT NULL REFERENCES ni_identity(id),
     source_system TEXT NOT NULL,
     source_id     TEXT NOT NULL,
     match_basis   TEXT NOT NULL,
     match_class   TEXT NOT NULL,
     status        TEXT NOT NULL,
     evidence      JSONB,
     decided_by    TEXT,
     decided_at    TIMESTAMPTZ,
     created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
     UNIQUE (identity_id, source_system, source_id)
   )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS ni_identity_link_one_confirmed ON ni_identity_link (source_system, source_id) WHERE status = 'confirmed'`,
  // the independent business attributes set by staff (registered / claimed / verified / active member are read from the website's records, not stored)
  `CREATE TABLE IF NOT EXISTS ni_identity_attribute (
     identity_id TEXT NOT NULL REFERENCES ni_identity(id),
     attribute   TEXT NOT NULL,
     value       BOOLEAN NOT NULL,
     source      TEXT NOT NULL,
     note        TEXT,
     asserted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     asserted_by TEXT,
     PRIMARY KEY (identity_id, attribute)
   )`,
  `CREATE TABLE IF NOT EXISTS ni_identity_event (
     id          BIGSERIAL PRIMARY KEY,
     identity_id TEXT,
     action      TEXT NOT NULL,
     before      JSONB,
     after       JSONB,
     actor       TEXT,
     at          TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS ni_identity_event_identity ON ni_identity_event (identity_id, at)`,
  // a directory card that another card of the same identity replaces in the desktop feed (one card per company)
  `CREATE TABLE IF NOT EXISTS ni_card_suppression (
     directory_id INTEGER PRIMARY KEY,
     identity_id  TEXT NOT NULL,
     created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  // parent / subsidiary / joint-venture relationships between separate legal entities: set by a person only, never by matching
  `CREATE TABLE IF NOT EXISTS ni_identity_relation (
     parent_id  TEXT NOT NULL REFERENCES ni_identity(id),
     child_id   TEXT NOT NULL REFERENCES ni_identity(id),
     kind       TEXT NOT NULL,
     source     TEXT,
     created_by TEXT,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     PRIMARY KEY (parent_id, child_id, kind)
   )`,
];
