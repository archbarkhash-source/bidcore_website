# Contractor verification and trust: audit and plan

Status: audit and proposal only. Nothing is built. The specification we were given stops in the middle of Level 4 ("Applicable ISO and"), so everything after it still has to be sent.

## 1. What exists today (audited 2026-12-13)

| Area | What is there | Where |
|---|---|---|
| One badge | A single yes/no **Verified** badge. The admin gives it after checking a company and writes a note saying how. Every give or take-away is written to the admin change log. | `directory_companies.admin_verified_at`, `admin_verified_note`; `setCompanyVerified` in `src/lib/admin-companies.ts`; screen `src/components/admin/CompanyVerification.tsx` (Admin > Company verification) |
| Registration numbers | GSTIN and Udyam are saved on the company profile, format-checked only, shown publicly in part (masked). Nothing is checked against a register. | `company_extras.gstin/udyam`; `parseBusiness`, `maskGstin`, `maskUdyam` in `src/lib/company-profile-core.ts` |
| Claimed identifiers | CIN and GSTIN the member types when adding a company. A claim only: never shown, never checked. | `member_company_identifiers` (`src/lib/member-identifiers.ts`) |
| Sign-up proof | Email one-time code (hashed, 10 minutes, 5 attempts). Free mail domains (gmail, outlook, yahoo ...) are refused, so a company-domain email is needed. The mobile number is not verified. | `src/lib/otp.ts`, `src/lib/email-domain.ts` |
| Who owns a profile | A member's company is `member:<userId>`. Tender Connect accounts are linked to a company through `tc_account_company` (by the member or the admin). | `directory-schema.ts` |
| Where a listing came from | `source_url`, `verified_on` (date of last admin edit), `created_at`, and the `member:` key prefix tell a member-added company from an admin or imported one. There is no source type and no "unclaimed" state. | `directory_companies` |
| Who reads the badge | The public company page, the directory cards, the admin lists, the acquisition dashboard, the Tender Connect gateway and the program's Contractor Network all read the same yes/no `verified`. | `software-gateway.ts`, `tc-company.ts`, `acquisition.ts`, `admin-completion.ts` |
| Documents | Images only (logo, cover, project and product pictures), stored in the database and served openly. There is no private document store. | `company_images` |

## 2. Gaps against the specification

1. One badge, not four independent levels. Nothing records which level a company has, by what method, who decided, or when it lapses.
2. No Unclaimed Profile state. Admin and imported companies look the same as claimed ones.
3. No checks against authoritative registers (GST, MCA, LLP, Udyam, state contractor registers).
4. No proof that the person is authorised for the company: an email code proves a mailbox, not ownership. There is no domain-to-website match and no authorisation letter flow.
5. No private store for evidence documents (work orders, completion certificates, licences, ISO certificates).
6. No review queue with reasons, no rejection, no expiry or re-verification, and no log of who saw which document.
7. The current badge means whatever the admin's note says, so it cannot be told apart by level.

## 3. Proposed design (reuse first, nothing duplicated)

- **Keep** the admin Company verification screen, the change log, the Verified badge reads and the gateway field. **Add** a `company_verifications` table (company key, level `business | owner | capability`, status `pending | verified | rejected | expired`, method, evidence reference, reviewer, decided at, expires at, note). A company's level is computed from it, so the four levels stay independent.
- **Existing badge:** show the current admin Verified as it is until each company is re-reviewed under the new levels (no automatic promotion to Business Verified, because nobody recorded which register was checked).
- **Gateway and program:** keep the `verified` field working. Add `levels` beside it so Tender Connect can show the right badge later without breaking the installed v0.2.x programs.
- **Level 1:** Unclaimed Profile is a neutral label for companies with no member linked. Add `source_type` (admin, import, public source, member) beside the existing `source_url`.
- **Level 2:** structure checks that need no outside service (GSTIN check digit and embedded PAN and state code, CIN and LLPIN pattern, Udyam pattern), then an admin check recorded with the register used and a link. GSTIN is never required.
- **Level 3:** email code to an address on the company's website domain, plus the existing company-domain rule, plus an authorisation letter upload for exceptions and an admin approval path. Mobile or email code alone never gives the badge.
- **Level 4:** evidence uploads to a new **private** store (not the open image route), reviewed by the admin per document type, with an expiry date for licences.
- **Privacy:** evidence documents are never public, are shown only to the company and the reviewing admin, and every view is logged. Retention and deletion rules need your decision (India's data protection law applies).

## 4. Decisions needed from the owner before building

1. Send the rest of the specification (it was cut off during Level 4).
2. **Cost:** checking GSTIN, CIN, LLPIN or Udyam automatically against the official registers needs a paid data provider (the official portals use captchas and have no free public service). Phase 1 below does not use one. Approve a provider only if you want that in Phase 2.
3. Should the existing admin Verified companies stay as they are until reviewed (recommended), or be moved to Business Verified now?
4. How long evidence documents are kept, and who besides you may review them.

## 5. Phases

- **Phase 1 (no paid service):** the four-level data model, Unclaimed label, structure checks, admin review queue with notes and expiry, Business and Owner badges on the website, gateway `levels` field, tests.
- **Phase 2:** private evidence store and Level 4 review, domain-match email code, authorisation letter flow.
- **Phase 3 (needs approval):** automatic register lookups through a paid provider; bulk onboarding tools for the 100,000 target.
