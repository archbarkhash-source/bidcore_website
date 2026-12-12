# Tender Connect: one platform on web and desktop. Assessment and plan (draft for approval)

Status: read-only assessment. Nothing in this plan has been built, committed or deployed. Evidence is cited as file paths. The desktop project (`bidcoreai`) was only read.

## 1. What exists today

**Website (bidcore-website: Next.js on Vercel, Neon Postgres, Prisma plus raw SQL tables)**
- Public directory, company profiles, public tenders (`site_tenders`), admin screens, member sign-in with email code (`prisma/schema.prisma`: User, MemberCompany, SignupOtp).
- A gateway for installed programs, already live: `/api/software/activate` (signed Ed25519 licence + computer code, 24-hour token), `/api/software/directory` (company cards only), `/api/software/[...path]` (publish tender, upload files in 4 MB pieces, send invitations, read responses, messages, contact requests) (`src/lib/software-gateway.ts`, `software-licence-core.ts`, `tc-gateway.ts`).
- Contractor portal at `/invite/[token]`: 6-digit code to the invited address, then answer / bid / upload, no software needed (`tc-core.ts`: portal cookie, `tc_portal_codes`).
- Tables `tc_tenders, tc_files, tc_file_chunks, tc_invitations, tc_bids, tc_messages, tc_contact_requests, tc_suppressions, tc_events, tc_accounts, tc_account_tenants` (`src/lib/tc-schema.ts`).

**Desktop (bidcoreai: Electron shell, React/Vite frontend, Python FastAPI backend, private local PostgreSQL)**
- Tender Connect is a separate build (`desktop/app/builder.tender-connect.yml`, `frontend/src/tender-app/`), data on the computer's disk, licence checked offline (`desktop/app/src/lib/licensing.js`).
- It already talks to the website: directory sync (`backend/bidcore_network_sync.py`), invitations and response sync (`backend/bidcore_invites.py`, `bidcore_invites_routes.py`), public tender publishing straight into the website database (`backend/website_publish.py`).
- The React frontend already has a web mode: `frontend/src/config.ts` reads `VITE_API_URL` when it is not inside Electron.

## 2. Reliability issues named in the brief: status

| Issue | Status | Evidence |
|---|---|---|
| Licence renewal loses history | Fixed on the website side | Records belong to `tc_accounts`; licences/trials join it (`tc-account.ts`, `tc_account_tenants`) |
| Failed invitation e-mail shown as sent | Fixed | "marked sent only when bidcore.in says an e-mail left", `resend` (`bidcore_invites.py`); pending/stale handling `tc-gateway.ts:376-399` |
| Two computers overwrite a tender | Partly fixed | `package_key`, `origin_activation` columns (`tc-schema.ts`); no version number or compare-and-swap on update yet |
| Failed quotation validation hides a bid | Fixed on desktop | Bid kept and marked "needs review" (`bidcore_invites.py`) |
| Duplicate publishing | Fixed | `UNIQUE (tenant_id, local_ref)`, `UNIQUE (tender_id, company_key)` |
| Double bid submission | Fixed | `request_key` + `UNIQUE (invitation_id, request_key)`, revisions (`tc-gateway.ts:670-702`) |
| Unreliable retrieval | Mostly fixed | cursor-based `GET /responses`; needs a retry/health view for users |

These were checked by reading code, not by running the end-to-end tests. They must be re-run as acceptance tests before launch.

## 3. Recommended architecture (minimum new infrastructure)

One platform, two front doors, no new services:

1. **Shared server = the existing website project.** The web workspace is new Next.js pages under one route group, calling the same `tc-*` functions the desktop gateway uses. No second backend.
2. **Web login** = existing member account (e-mail code). New table `tc_account_users (user_id, account_id, role)` links a member to the company account. The desktop keeps licence activation; "Connect desktop" links a licence/installation to the same `tc_accounts` row (the owner-approved link already exists as a manual step: `npm run software -- link`).
3. **Documents** move from database chunks to object storage (Cloudflare R2 or Vercel Blob) with direct signed uploads. Database chunks are fine for pilot volume, not for 1,000+ companies.
4. **Desktop** stays as is for local-only projects and adds an explicit "Connect project" action for projects that should live on the server.
5. **Do not port the Python backend to the web.** Estimating, takeoff and AI stay desktop-only. The web workspace covers only tendering, network, quotations, comparison and awards.

Alternatives considered
- A. Run the existing React app against a hosted copy of the Python backend: fastest UI reuse, but needs an always-on server and a multi-tenant database, which is the expensive architecture the brief wants to avoid. Not recommended.
- B. New Next.js workspace on the existing gateway (recommended): reuses data, auth and e-mail; UI is rebuilt for the 7 modules in the brief only.
- C. Web-only for new customers, desktop frozen: lowest effort but breaks existing desktop users. Not recommended.

## 4. Component classification

| Component | Class | Evidence |
|---|---|---|
| Company identity separate from licence | Already implemented | `tc-account.ts` |
| Public directory, profiles, public tenders | Already implemented | `directory.ts`, `site_tenders` |
| Private invitations, portal, bid revisions | Already implemented | `tc-gateway.ts`, `/invite/[token]` |
| Licence verification, device limit, revocation | Already implemented | `software-gateway.ts` |
| Web login to account link | New development | no member-to-`tc_accounts` link exists |
| Web workspace pages (projects, packages, network, quotations, comparison, awards) | New development | none exist; desktop UI in `frontend/src/tender-app/` is the design reference |
| Server-side projects and packages (connected) | New development | server holds only the published tender, not the project |
| Personal contractor directory on the server | New development | exists only in desktop `contractor_db` |
| Controlled sync with versions and conflict detection | Requires modification | add `version` column and `If-Match` on tender update |
| Comparison and awards on the server | New development | desktop `bid_packages_routes.py`, `awards.py` hold them locally |
| Document storage for scale | Requires modification | `tc_file_chunks` in Postgres |
| Open in Tender Connect link | Reusable, needs desktop work | website button done; desktop must register `tenderconnect://` |
| Subscription entitlements shared by web and desktop | Requires modification | licences exist; web entitlement table does not |
| Payments, takeoff, AI, scraping, ERP | Unnecessary for initial launch | outside scope |

## 5. Database changes (all additive)

`tc_account_users`, `tc_projects`, `tc_packages` (project, package, status, `version`), `tc_network_contacts` (private, per account), `tc_awards`, `tc_entitlements (account_id, plan, valid_to, source)`, plus `version` on `tc_tenders`. Nothing existing is altered or dropped. Public pages never read the private tables.

## 6. Security

- Every query is scoped by `account_id` on the server; a subcontractor's portal session is for one invitation only (already true: portal cookie is per invitation).
- Public tender pages use a whitelist (already true in `website_publish.py`); keep it for server-created tenders.
- Private contacts never copy into `directory_companies`; enforce with separate tables and a test.
- Add per-user roles (owner, member) before inviting a second user to an account.
- Rate limits and audit already exist for the gateway (`software_api_log`, `tc_events`); extend to web routes.

## 7. Web address and Vercel

- `app.tender-connect-bidcore.in` is a different registrable domain from `bidcore.in`, so a sign-in cookie on `www.bidcore.in` does not reach it. Either (a) sign in again on the app address with a one-time hand-off from bidcore.in, or (b) use `app.bidcore.in` (same cookie scope, same DNS zone, nothing to buy). Recommendation: (b), or (a) only if the new domain is wanted for branding.
- Same Vercel project, extra domain, with a rewrite so `app.` serves only `/workspace/*` and public pages stay on `www.`. Needs: owning the domain, adding it in the Vercel project's Domains, the DNS record Vercel shows, and `SESSION` cookie domain set accordingly. These are account actions for the owner.

## 8. Rough monthly cost (planning figures, to be verified against current Vercel, Neon, R2 and e-mail price lists)

| Registered companies | Assumptions (active users / tenders per month / invitations / bids / storage / e-mails) | Fixed | Usage | Total |
|---|---|---|---|---|
| 100 | 30 / 40 / 400 / 120 / 2 GB / 1.5k | about $40 (hosting seat, database, domain) | about $0-5 | $40-45 |
| 1,000 | 300 / 400 / 4k / 1.2k / 20 GB / 15k | about $45-90 | about $5-25 | $55-110 |
| 5,000 | 1.5k / 2k / 20k / 6k / 100 GB / 75k | about $90-150 | about $40-120 | $130-270 |
| 20,000 | 6k / 8k / 80k / 24k / 400 GB / 300k | about $150-300 | about $150-400 | $300-700 |

Biggest variables: database size (documents), e-mail volume, function time on comparison pages. No GPU, search cluster or microservice is needed at any of these sizes.

## 9. Phases and effort (one developer, rough)

- A. Assessment and this plan: done (read-only).
- B. Foundation: account-user link, entitlements, version column, storage move, re-run reliability tests: 2-3 weeks.
- C. Web workspace (tendering, opportunities, network, directory, invitations, quotations, comparison, awards), mobile-responsive: 6-8 weeks.
- D. Desktop integration: register `tenderconnect://`, "Connect project", sync with offline queue and conflict screen: 4-5 weeks (needs changes in the desktop project).
- E. Testing, pilot with real companies, price test: 3-4 weeks.

## 10. Decisions needed before any build

1. Web address: **decided, `app.tender-connect-bidcore.in`** (12 December 2026). The sign-in is separate on that domain; see `docs/vercel-setup.md` section 5. Also added as a second address: `app.bidcore.in/tender-connect` (path on the `bidcore.in` domain, keeps the same sign-in). One of the two is to be the real address; the other redirects to it.
2. Approve architecture B (new web pages on the existing gateway).
3. Document storage: Vercel Blob or Cloudflare R2.
4. Whether web and desktop share one subscription from day one.
5. Permission to change the desktop project (protocol link, project connect, sync). It was read-only so far.
6. Which login to use for the live test (an email address of yours).

The 18 acceptance tests in the brief stay as the launch gate; none of them has been run yet.
