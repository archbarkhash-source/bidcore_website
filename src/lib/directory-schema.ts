// The directory's tables, one statement per entry (Prisma runs one statement per raw call). Idempotent: safe to run again.
// Created by `npm run directory:import`; not part of prisma/schema.prisma on purpose, so `prisma db push` never touches them.
export const DIRECTORY_SCHEMA_SQL: string[] = [
  `CREATE TABLE IF NOT EXISTS directory_companies (
     id          SERIAL PRIMARY KEY,
     key         TEXT NOT NULL UNIQUE,
     slug        TEXT NOT NULL UNIQUE,
     name        TEXT NOT NULL,
     type        TEXT NOT NULL,
     city        TEXT NOT NULL,
     state       TEXT,
     trades      TEXT[] NOT NULL DEFAULT '{}',
     website     TEXT,
     email       TEXT,
     phone       TEXT,
     address     TEXT,
     source_url  TEXT,
     verified_on DATE,
     listed      BOOLEAN NOT NULL DEFAULT TRUE,
     updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `ALTER TABLE directory_companies ADD COLUMN IF NOT EXISTS country TEXT NOT NULL DEFAULT 'India'`,
  // The contact person of a company, and the admin's switch that keeps a company's profile off tenders published under its name.
  `ALTER TABLE directory_companies ADD COLUMN IF NOT EXISTS contact_name TEXT`,
  `ALTER TABLE directory_companies ADD COLUMN IF NOT EXISTS designation TEXT`,
  `ALTER TABLE directory_companies ADD COLUMN IF NOT EXISTS tender_hidden BOOLEAN NOT NULL DEFAULT FALSE`,
  // The admin's switches that keep a company's contact e-mail or phone off the directory pages (the contact stays on file; enquiries are still delivered to the e-mail).
  `ALTER TABLE directory_companies ADD COLUMN IF NOT EXISTS hide_email BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE directory_companies ADD COLUMN IF NOT EXISTS hide_phone BOOLEAN NOT NULL DEFAULT FALSE`,
  // The Verified badge: set only by the website admin after checking the company (admin-companies.ts). A company is verified while admin_verified_at is set.
  `ALTER TABLE directory_companies ADD COLUMN IF NOT EXISTS admin_verified_at TIMESTAMPTZ`,
  `ALTER TABLE directory_companies ADD COLUMN IF NOT EXISTS admin_verified_note TEXT`,
  // Which Tender Connect company accounts belong to which directory company (set when a member links, or by the admin). No foreign key on purpose: the directory must keep working
  // when the Tender Connect tables do not exist yet. A company with a row here shows the "Tender Connect user" badge, a free trial included.
  `CREATE TABLE IF NOT EXISTS tc_account_company (
     account_id  UUID NOT NULL,
     company_key TEXT NOT NULL,
     linked_by   TEXT NOT NULL DEFAULT 'member',
     linked_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
     PRIMARY KEY (account_id, company_key)
   )`,
  `CREATE INDEX IF NOT EXISTS tc_account_company_key ON tc_account_company (company_key)`,
  // When a company was added (empty for the ones imported before this was kept); the admin's acquisition dashboard counts profiles added per day by it.
  `ALTER TABLE directory_companies ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ`,
  `ALTER TABLE directory_companies ALTER COLUMN created_at SET DEFAULT now()`,
  // The PIN code of the company's address (optional). A search by code also reads one written in the address, see pincode-core.ts.
  `ALTER TABLE directory_companies ADD COLUMN IF NOT EXISTS pincode TEXT`,
  `CREATE INDEX IF NOT EXISTS directory_companies_city_type ON directory_companies (city, type)`,
  // Profile extras, keyed like the directory ("member:<id>" for a member's own company), so they survive a company being hidden and shown again.
  `CREATE TABLE IF NOT EXISTS company_extras (
     company_key TEXT PRIMARY KEY,
     keywords    TEXT[] NOT NULL DEFAULT '{}',
     radius_km   INTEGER,
     logo_id     TEXT,
     updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  // Business details a company may add to its profile. The GSTIN and Udyam number are kept whole and shown only partly (company-profile-core.ts).
  `ALTER TABLE company_extras ADD COLUMN IF NOT EXISTS cover_id TEXT`,
  // The cover picture is a slideshow of up to five pictures: cover_id is the first, these are the others in order.
  `ALTER TABLE company_extras ADD COLUMN IF NOT EXISTS cover_extra_ids TEXT[] NOT NULL DEFAULT '{}'`,
  `ALTER TABLE company_extras ADD COLUMN IF NOT EXISTS summary TEXT`,
  `ALTER TABLE company_extras ADD COLUMN IF NOT EXISTS project_min DOUBLE PRECISION`,
  `ALTER TABLE company_extras ADD COLUMN IF NOT EXISTS project_max DOUBLE PRECISION`,
  `ALTER TABLE company_extras ADD COLUMN IF NOT EXISTS office_address TEXT`,
  `ALTER TABLE company_extras ADD COLUMN IF NOT EXISTS established INTEGER`,
  `ALTER TABLE company_extras ADD COLUMN IF NOT EXISTS employees TEXT`,
  `ALTER TABLE company_extras ADD COLUMN IF NOT EXISTS turnover TEXT`,
  `ALTER TABLE company_extras ADD COLUMN IF NOT EXISTS gstin TEXT`,
  `ALTER TABLE company_extras ADD COLUMN IF NOT EXISTS udyam TEXT`,
  `ALTER TABLE company_extras ADD COLUMN IF NOT EXISTS payment_modes TEXT[] NOT NULL DEFAULT '{}'`,
  `ALTER TABLE company_extras ADD COLUMN IF NOT EXISTS property_types TEXT[] NOT NULL DEFAULT '{}'`,
  // Enquiries signed-in members send from a company's page.
  `CREATE TABLE IF NOT EXISTS company_enquiries (
     id           SERIAL PRIMARY KEY,
     company_key  TEXT NOT NULL,
     member_id    TEXT NOT NULL,
     product_name TEXT,
     quantity     TEXT,
     message      TEXT NOT NULL,
     created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS company_enquiries_company ON company_enquiries (company_key, created_at)`,
  `CREATE INDEX IF NOT EXISTS company_enquiries_member ON company_enquiries (member_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS company_products (
     id          SERIAL PRIMARY KEY,
     company_key TEXT NOT NULL,
     kind        TEXT NOT NULL DEFAULT 'product',
     name        TEXT NOT NULL,
     description TEXT,
     rate        DOUBLE PRECISION,
     unit        TEXT,
     image_id    TEXT,
     created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS company_products_key ON company_products (company_key)`,
  // Search keywords of one product or service (what a buyer would type to find it).
  `ALTER TABLE company_products ADD COLUMN IF NOT EXISTS keywords TEXT[] NOT NULL DEFAULT '{}'`,
  // Past projects a company shows on its page, as the company describes them. The picture is in company_images.
  `CREATE TABLE IF NOT EXISTS company_projects (
     id          SERIAL PRIMARY KEY,
     company_key TEXT NOT NULL,
     title       TEXT NOT NULL,
     location    TEXT,
     year        INTEGER,
     description TEXT,
     image_id    TEXT,
     created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS company_projects_key ON company_projects (company_key)`,
  // The client the project was done for (location holds the city).
  `ALTER TABLE company_projects ADD COLUMN IF NOT EXISTS client TEXT`,
  `CREATE TABLE IF NOT EXISTS company_images (
     id          TEXT PRIMARY KEY,
     company_key TEXT NOT NULL,
     mime        TEXT NOT NULL,
     data        BYTEA NOT NULL,
     created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS directory_contact_views (
     member_id  TEXT NOT NULL,
     company_id INTEGER NOT NULL REFERENCES directory_companies(id) ON DELETE CASCADE,
     day        DATE NOT NULL DEFAULT CURRENT_DATE,
     PRIMARY KEY (member_id, company_id, day)
   )`,
];
