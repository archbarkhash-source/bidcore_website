# Mission 1 Lakh: implementation report (audit, source inventory, plan)

Status: **report only. Nothing has been built, imported, published, bought or sent for this mission.** Written 2026-12-13 from a read-only audit of the website code, the live database (read-only counts) and the sibling `bidcoreai` repository, plus web research on data sources.
This report is section 25 of the brief ("deliver a comprehensive implementation report first"). Phase 1 build starts only after the approvals in section 16.

How to read the evidence marks: **[seen]** = I opened it in the code or database, or a search result stated it. **[not confirmed]** = a search result mentioned it but I did not open the page or file. **[not found]** = I looked and did not find it. Nothing below is guessed and stated as fact.

---

## 1. Existing architecture assessment (what the audit found)

### 1.1 The live numbers today (read-only counts, 2026-12-13)

| Store | Rows | Notes |
|---|---|---|
| `directory_companies` (the public contractor directory, `/contractor/<slug>`) | **63** (62 listed, 2 admin-Verified, 3 member-added) | 44 EPC, 12 Subcontractor, 3 Design-Build, 2 General, 1 Supplier, 1 Consultant. Maharashtra 35, Delhi 25, **Tamil Nadu 2 (both Chennai)**, UP 1. 59 have a `source_url`, 56 an email, all 63 a website |
| `companies` (MCA-registry / marketplace-era table, Prisma) | 154 (120 active) | 19 in Tamil Nadu. **0 have a CIN and 0 are claimed**, so the MCA link is not in use |
| `member_companies` / `users` | 4 / 6 | |
| `ni_identity` (canonical company identity, Network Intelligence) | **0** | tables exist (deployed), nothing resolved yet |
| `tender_awards` | 0 | the award pages exist, no awards published |
| `site_tenders` | 3 | |
| `profile_requests` | 56 | company-profile requests received |

So the starting point is **63 listed companies, 2 in Tamil Nadu**. Everything in the targets table (100,000) is future work and is not in the system.

### 1.2 What the website already has

| Area in the brief | What exists | Where |
|---|---|---|
| Directory, search, filters, company pages | Yes. Type, city, state, trade, keyword, PIN, radius search; company page with products, projects, images, reviews, enquiry | `src/lib/directory*.ts`, `src/app/contractor/[slug]`, `src/app/explore`, `/near-me` |
| Admin company management | Yes. Tabs, Save as draft, Preview, cover slideshow, Verified toggle with note, change log | `src/components/admin/CompanyAdmin.tsx`, `admin-companies.ts` |
| Bulk import | A CSV importer (`npm run directory:import`, dry-run, matches by website host or name+city, never re-enables a switched-off company). A researched-JSON importer (company needs its own website or company-domain email). An **MCA company-master importer** reading the data.gov.in per-RoC CSVs, keeping NIC 41xxx / 42xxx (2008) and 452xx (2004) by the industry code inside the CIN, ranked by paid-up capital | `scripts/directory-import.ts`, `prisma/import-research.ts`, `prisma/import-mca.ts` |
| Duplicate detection | **Yes, and strong.** The Network Intelligence canonical identity: exact match on CIN, GSTIN or PAN (PAN is inside every GSTIN); name or domain only ever a *candidate* for a person; subsidiaries and JVs never auto-merged; every change in `ni_identity_event`, reversible, `unmerge` | `src/lib/ni-identity*.ts`, `ni-schema.ts`, gateway `/api/software/ni/*` |
| Acquisition source tracking | Ten named sources already (`existing_directory`, `automated_research`, `direct_outreach`, `industry_association`, `contractor_referral` ...), `origin_source` kept apart from `registration_source` | `ni-identity-core.ts` `ACQUISITION_SOURCES` |
| Funnel dashboard | Admin Acquisition: channels (`?src=`, cookie `bc_attr`), links the admin shares, profiles added per day | `src/lib/acquisition*.ts`, `/admin/acquisition` |
| Member invitations / referrals | Members invite by e-mail; invited addresses kept as keyed hashes only; opt-out; per-day limit; invite code `?ref=` | `src/lib/invites.ts`, `invite-core.ts`, `/api/network-invite` |
| Claim | **A claim route exists for the `companies` table**: signed-in member whose e-mail domain matches the company's website or e-mail claims it and it is marked "claimed and verified" | `src/app/api/companies/claim/route.ts`. Not for `directory_companies` |
| Company profile builder | Member profile in steps (basic, About Us, Projects, Business, Services, Areas, Credentials); keyword suggestions; GSTIN / Udyam stored, masked | `MyCompanyView.tsx`, `CompanyProfileEditor.tsx` |
| SEO | `sitemap.ts` (hourly), `robots.ts`, JSON-LD component, category pages `/contractors/<slug>` (types and Mumbai/Delhi), **specialty trade x city pages that list a city only where a company does that trade** (no empty combinations), award pages, tender pages, Open Graph images, Vercel Analytics | `sitemap.ts`, `specialty*.ts`, `contractor-categories.ts` |
| Awards | Admin adds and publishes tender awards; public `/award-results` | `awards*.ts`, `/admin/awards` |
| Tender Connect link | Gateway `/api/software/directory` feeds company cards (no contact details) to the program; `tc_account_company` links a program account to a company; received invitations; publish-to-bidcore (built today) | `src/app/api/software/*` |
| Desktop research (Network Intelligence, approved 2026-12-05) | Designed: Research Inbox, AI extraction with evidence quotes validated against the source, automated project research, relationship pipeline, content-ready records, "LinkedIn is never fetched". Website side (identity, links, suppression) built; desktop screens partly pending | `bidcoreai/docs/network-intelligence/PHASE1_DESIGN.md` |
| Verification | A single yes/no admin Verified badge. Audit and 4-level plan already written | `docs/contractor-verification-audit-and-plan.md` |

### 1.3 Overlaps to resolve, not to duplicate

1. **"Contractor Intelligence" (this brief) vs Network Intelligence (already designed).** NI is the *desktop, staff-private* research tool for one project at a time (Research Inbox, relationships, outreach drafts) and owns the canonical identity. The new module is the *website admin bulk ingestion* path (registers, files, associations) that ends in public listings. **They must share one identity table (`ni_identity`)** and one source vocabulary. Proposal: Contractor Intelligence lives under `/admin/contractor-intelligence`, calls the NI resolver for every row, and never keeps its own company identity.
2. **Two claim paths** (`companies` claim by e-mail domain; the planned directory claim). One claim engine only, built on the verification plan. The existing route marks a company "verified" on a domain match alone, which the verification plan says is not enough (a mailbox is not ownership). It should be changed to "claimed", with Verified left to the evidence levels.
3. **Two company tables** (`companies`, 154 rows, MCA/marketplace; `directory_companies`, 63 rows, the one the website and the programs use). New acquisition goes into `directory_companies` only; `companies` is left as it is.
4. **The MCA importer ships with `companies` and keeps only NIC 41/42/452.** Specialised trades (the 35,000-company target) sit in **NIC division 43** (building completion, electrical, plumbing, specialised construction). The filter must be widened or the specialist segment will be empty [the NIC mapping is from my knowledge of the classification; confirm against the dataset's own fields].
5. **Dashboard.** `/admin/acquisition` already counts channels and profiles per day. The Mission 1 Lakh funnel extends it; no second dashboard.

### 1.4 What does not exist (the real gaps)

Source registry; import jobs with preview, field mapping, pause/resume, rollback, history; staging area; per-field source and confidence; **publication states** (research / admin-approved listing / owner-managed) and the **Unclaimed** label on `directory_companies`; claim flow for directory companies; correction or removal request on a public page; association module; QR codes; shareable showcase graphic; EPC private vendor import (exists only on the desktop side as My Contractor Network, see 1.5); state/city/trade target configuration; Search Console verification (no `google-site-verification` tag found) ; PDF and Excel parsing libraries (none in `package.json`); referral tracking beyond invite codes; sponsored placements; payments (none, and none should be added without approval).

### 1.5 Tender Connect side

My Contractor Network (desktop) holds a company's *private* contractors; the public directory arrives through the gateway as cards only. That separation (private vs public) already exists and must be kept. The program does not currently import a company's Excel of vendors into the website, and should not: private vendor databases stay on the customer's computer; only a vendor's own claim creates a public record.

---

## 2. Reusable vs new (summary)

| Reuse as is | Extend | Build new |
|---|---|---|
| directory tables and pages, NI identity, `ensureSchema` pattern, admin audit log, `directory-import.ts`, MCA importer, sitemap and specialty pages, acquisition channels, invites, awards, gateway | `directory_companies` (source type, publication state, claim state), `/admin/acquisition` (funnel), MCA importer (NIC 43, state filter), claim route, sitemap (state/city pages with a minimum-content rule) | source registry, import jobs and staging, field evidence, admin review queue, association module, QR / showcase, referral tracking, correction/removal requests, Mission 1 Lakh landing page, targets table |

---

## 3. Data source inventory (section 5 of the brief)

I searched for each source. **No source below is "Approved" yet.** Classification is the *recommended* one after what I could see; reading each dataset's own licence line and the portal's terms is the first Phase 0 task. Nothing is to be fetched from a site that forbids it, and no CAPTCHA, login, paywall or rate limit is to be bypassed.

| # | Source | Official URL (as found) | What I found | Recommended class | Open points |
|---|---|---|---|---|---|
| 1 | **MCA Company Master Data, RoC-wise** (Open Government Data) | data.gov.in resource "Registrars of Companies (RoC)-wise Company Master Data"; MCA "master data" page | [seen] Dataset exists, monthly granularity, last modified 14/11/2025 per the listing; descriptions say master details of companies registered with RoC; very large; queries to the NDSAP team. [seen] Our importer already reads per-RoC CSVs from it | **Approved for manual import** (file download, our importer), automated later if an API/key exists | Licence per dataset (GODL-India permits commercial use with attribution [not confirmed on the final text]); which fields it carries (e-mail? address? NIC?) not confirmed; keep **no e-mail or phone** from it. Third-party "MCA scrapers" on marketplaces exist: **not to be used** |
| 2 | **Udyam (MSME) registered units** | data.gov.in "List of MSME Registered Units under UDYAM", district-wise datasets; Udyam metadata PDF | [seen] Datasets listed; MSME ministry says it shares Udyam data by webservice on the OGD platform; some listings carry "Open Government License, India"; [seen] metadata says data is "view only" and cross-validated with CBDT and GSTN | **Under review** | Whether the per-unit list is downloadable in bulk (some pages show 0 downloads) [not confirmed]; which fields (name, NIC, district?) unknown; counts per district are the safe use |
| 3 | **NHAI awarded-project lists** | nhai.gov.in "List of Civil Project awarded till date" PDFs (Jan 2025, Mar 2025 ...), "awarded not appointed" lists | [seen] PDFs list project, NH number, length, LOA date, awarded cost, PIU mode, **concessionaire**, state | **Approved for manual import** as *award evidence* (company name only, no contacts) | Reuse terms of the PDFs not confirmed. Best used for the awards pages and for listing winners as "Research record" |
| 4 | **Tamil Nadu authority tender-result PDFs** (e.g. CMWSSB "Settled Tender" monthly lists; SIPCOT, TANGEDCO, TN Highways, TNHB, Chennai Corporation to be located) | cmwssb.tn.gov.in/sites/default/files/upload/... | [seen] CMWSSB publishes settled-tender PDFs with bidders, quoted values, **successful contractor and contract value** | **Approved for manual import** as award evidence (public record the authority itself publishes) | Terms not confirmed; format varies per authority so each needs its own mapping; the other authorities' pages not yet found |
| 5 | **Tamil Nadu PWD registered contractors** (Class IA, I-IV) | tn.gov.in citizens' charter PDFs; G.O. (Ms) 195 of 14.12.2021 and G.O. (Ms) 37 of 17.06.2022 | [seen] Registration rules and class value limits are published. [not found] a **public list of registered contractors** by name | **Permission required** | Ask the Chief Engineer's registration office whether a list can be shared. The classes are useful as a *claimed qualification* a company can state with its registration number |
| 6 | **CPWD enlisted contractors** | cpwd.gov.in, CEMS portal | [seen] Enlistment rules exist (several editions). [not found] a published master list; enlistment orders are said to be downloaded from CEMS by the applicant | **Permission required / Restricted** (login portal) | Do not try to reach CEMS. Treat enlistment as an owner-declared credential with a certificate upload |
| 7 | **TN Electrical Licensing Board (TNELB)** | tnelb.gov.in; tnei.tn.gov.in downloads page | [seen] The downloads page lists "Licenses issued till 31.8.2021" [not confirmed contents]; board site has no searchable contractor directory in what I saw | **Under review** | Dated; holders may be individuals (personal data under the DPDP Act, see section 12); good for a trade check, weak for a listing |
| 8 | **Builders' Association of India (BAI) centres** (Coimbatore, Chennai, Kanchipuram ... centres are separate bodies) | BAI site and centre pages [not opened] | [seen] BAI describes itself as apex body, 20,000+ members over 200+ centres [association's own claim]. [not found] a public member directory | **Permission required** (partnership) | Membership lists only through an agreed data-sharing note, member by member consent |
| 9 | **CREDAI Tamil Nadu and city chapters** | [not found] | [not found] | **Permission required** | Same as BAI. CREDAI members are mostly developers, not subcontractors |
| 10 | **Companies' own websites and brochures** | the company's own domain | n/a | **Approved for manual import**, one company at a time, robots.txt respected, only business facts the company publishes | Used for enrichment of an already-identified company, never for discovery at volume |

**Not usable (policy, as the brief says):** BidEasy, InfraLens, Justdial, IndiaMART, LinkedIn databases; GST/Udyam aggregator sites that repackage government data (e.g. the GSTZen-type listing pages that came up in my search); marketplace "scraper actors". No automated fetch of any of them. State PHED, municipal registers, Karnataka/Gujarat/Maharashtra PWD lists, NHAI contractor panels and GeM were **not researched yet** and are listed as Phase 0 tasks, not as sources.

**What this means for the Tamil Nadu pilot (section 23 asks for ten usable sources):** I can name **four sources with evidence of usable public data** (MCA master data, NHAI awards, TN authority result PDFs, company websites), **one dataset to check** (Udyam), **two that are dated or partial** (TNELB, PWD rules) and **three that need permission** (CPWD, BAI, CREDAI). That is not yet ten *usable, permitted* sources. Reaching ten is a Phase 0 task: read each licence line, locate the remaining TN authorities' result lists (Highways, TNHB, SIPCOT, Chennai Corporation, Coimbatore, Madurai, Trichy corporations), and send the permission requests for items 5, 6, 8, 9. I would not claim ten until they are written down with their terms.

---

## 4. Recommended acquisition methodology

1. **Identity first, profile second.** A row from a register becomes an *Internal research record* (name, CIN or other register id, state, city, source, source date). It is resolved through the NI identity engine (exact CIN/GSTIN/PAN match only; everything else goes to a person). No contact details are stored from registers.
2. **Publish only what is useful.** A research record becomes a public *Unclaimed listing* only when an admin approves it and it has at least: legal name, one category, a city, and a traceable source. Counts shown to the public are "listings" and "verified" separately.
3. **Claim is the growth engine.** The company claims (free), uploads its profile PDF, the builder prefills (section 8), the company reviews and publishes. Verification runs by the verification plan, independently.
4. **Awards feed the pipeline.** Winners named in NHAI and TN authority result lists become research records, their award is shown as *evidence*, and the awards page links to the listing. This is the cheapest source of companies that actually win work.
5. **Associations and EPC vendors bring consented lists**; both enter through the same staging and review as any file.
6. **AI only where a human would otherwise type:** profile PDFs at claim time, and messy PDFs after the deterministic parser fails. Never for classification of register rows.

Heavy processing stays **on a local machine** (a script like `directory:import`), and only reviewed rows are sent to the website database. That keeps raw files and staging out of Neon and needs no cloud worker.

---

## 5. Proposed database changes (all additive, same `ensureSchema` pattern, no Prisma schema edit)

On `directory_companies` (new columns, default values keep everything as it is):
`source_type` (admin | import | register | association | epc_invite | member), `publication_state` (research | listed | owner), `claim_state` (unclaimed | claim_requested | claimed), `identity_id` (nullable link to `ni_identity`), `primary_category`, `completeness` (computed).

New tables:
- `ci_sources` (registry: organisation, url, format, coverage, categories, fields, update frequency, reuse permission, class, cost, reliability, last import).
- `ci_import_jobs` (source, file hash, mapping, status, counters, started/paused/finished, created_by) and `ci_import_rows` (row number, raw JSON kept only for the job's retention period, mapped values, status new | duplicate | uncertain | invalid | imported, resolution, error). The file hash and row hash make a second import of the same file a no-op ("incremental").
- `ci_field_evidence` (company key, field, value, source id, confidence, seen on). Only for fields we publish.
- `ci_targets` (category / state / city / trade targets, configurable; Tamil Nadu pilot rows first).
- `assoc_associations`, `assoc_links` (invite code, QR target), `assoc_members_invited` counters; `referrals`; `epc_vendor_campaigns` (counters only, never the EPC's vendor list).
- `ci_removal_requests` (correction or removal, with reason and outcome).
- Rollback = a job's imported company keys are listed, so rolling back unlists exactly those (never deletes a claimed company).

Nothing else: no new database, no queue, no microservice.

---

## 6. Admin workflow and UI (Contractor Intelligence, `/admin/contractor-intelligence`)

Tabs: **Sources** (registry, class, last import) · **Imports** (upload, preview, field mapping, validation errors, duplicate preview, run, pause/resume, history, rollback) · **Review queue** (uncertain duplicates, uncertain categories, one-click approve to Unclaimed listing) · **Targets & funnel** (the 8 categories x state/city, discovered → paying) · **Associations** · **Removal requests**. Each public listing is reviewed in the existing Company admin tabs; no second editor.

## 7. API requirements

Admin routes only (cookie-protected like the rest of `/admin`): create source, upload job, preview, run, pause, rollback, queue actions. Public: claim request, correction/removal request, association onboarding page, referral landing. Gateway: extend `/api/software/directory` with `publication_state`, claim state and verification levels (additive; installed 0.2.x programs ignore unknown fields).

## 8. AI profile builder

Reuse the NI extraction rule: **every extracted field carries a quote that must be found in the source text, otherwise it is dropped.** PDF text first with a native parser (needs one new library; PDF/XLSX parsing is not in the website today), AI only for what the parser cannot read, on the claimant's own document. A field the document does not contain stays empty. Cost control: one extraction per uploaded document, cached by file hash.

## 9. SEO requirements

Already good: server-rendered pages, hourly sitemap, JSON-LD, specialty trade x city pages that list a city only where a company does that trade. To add: state and city pages for contractors with a **minimum-content rule** (for example at least 5 listed companies and some text that is not boilerplate before the page is indexed; below that the page answers 200 for visitors but `noindex` and is left out of the sitemap); sitemap index split by type once past ~50,000 URLs (a sitemap file is limited to 50,000 URLs); canonical URLs and pagination; Search Console property verification; unclaimed profile pages with thin data `noindex` until they have a description and a project or award. **No fabricated reviews, ratings or descriptions** (the existing review table must stay real). Traffic: Vercel Analytics exists; Search Console data is read manually or by its API later.

## 10. Verification link

Mission 1 Lakh counts only what the verification plan defines. Imported records are never marked verified; the existing admin Verified badge stays as is until re-reviewed (decision still open from that document). The public statistics page shows *listings*, *Business verified*, *Owner verified*, *Capability verified* as four separate numbers.

---

## 11. Cost estimates (assumptions stated; the pilot replaces them with measured numbers)

Assumptions: a full profile with evidence ≈ 3 KB of row data, indexes about the same again; register-only research record ≈ 0.6 KB; review time 1 minute for a clean row, 4 minutes for an uncertain one, 85 / 15 split; AI used only on claim (profile PDF ≈ 20,000 tokens in, 2,000 out) and on messy PDFs; paid register lookups **not used**.

| Cost line | 1,000 profiles | 10,000 | 100,000 |
|---|---|---|---|
| Database storage (profile + indexes ≈ 6 KB) | ≈ 6 MB | ≈ 60 MB | ≈ 600 MB |
| Acquisition (local scripts, free government files) | staff time only | staff time only | staff time only; association and EPC channels cost outreach time |
| Manual review (0.85 x 1 + 0.15 x 4 = 1.45 min per record) | ≈ 24 hours | ≈ 240 hours | ≈ 2,400 hours |
| AI tokens if used on **every** record (not recommended) | 22 M | 220 M | 2.2 B |
| AI tokens if used only on claims (say 15% claim) | 3.3 M | 33 M | 330 M |
| Verification, structural checks | nil | nil | nil |
| Verification, paid register lookups | not approved; price per lookup unknown | | |
| Hosting | existing | existing | the free/Hobby limits of the database and Vercel are **not suited to 600 MB or to commercial use**; the NI design already notes Vercel Hobby is non-commercial and Pro is about USD 20 a month; the database plan limit must be checked before passing ~0.5 GB [current plan limits not confirmed] |

The review hours are the real cost, not infrastructure. Two ways to cut them: auto-accept rows with an exact register identifier and a clean name (no human), and let the **company itself** complete its profile at claim (the claim flow does the work the reviewer would). Rupee figures are left out on purpose: they depend on who reviews and on current provider prices, and both are unknown today.

---

## 12. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Source terms forbid reuse or automated fetching | Class every source first; only classes "approved" are imported; no scraping of directories; written permission for associations |
| **Personal data** (DPDP Act 2023; Rules notified 13 Nov 2025 [search result]). Proprietors and individual licence holders are people | Register rows keep company identity only; no personal e-mail or mobile published; whether publicly available business contacts are exempt is **unclear** per commentary I found, so legal advice before any contact is shown or used for outreach; correction/removal request on every public listing |
| Mass e-mailing to people who never asked | No outreach campaign without approval; the existing invite system hashes addresses and honours opt-out; consent-based association invites |
| Inflated counts | Public statistics from database counts only; listings and verified shown apart; targets never displayed as results |
| Thin pages hurt SEO | Minimum-content rule, `noindex` below it |
| Wrong merge of two companies | Exact identifiers only; everything else to a person; reversible |
| Existing claim marks "verified" on e-mail domain alone | Change to "claimed" in Phase 1 |
| Database growth on the free plan | Keep raw and staging local; send reviewed rows only |
| Companies mistaken for endorsing Bidcore | Unclaimed label and wording "listed from public records", never "member" |
| 100,000 is a target, not a result | Report genuine participation: claims, verified, enquiries, invitations, revenue |

## 13. Tamil Nadu pilot plan (section 23)

1. Phase 0 (no code): read the licence line of sources 1-4 and 10; send permission requests for 5, 6, 8, 9; locate the remaining TN authorities' result lists. Output: the ten-source table with terms.
2. Build the minimum importer (below) and process **up to 100 genuine records**: MCA master data for Tamil Nadu (NIC 41, 42 and 43 by CIN), NHAI/CMWSSB awarded contractors, cities in the brief's priority order (Chennai, Coimbatore, Tiruchirappalli, Madurai, Hosur, Salem, Tiruppur).
3. Measure: extraction accuracy (records checked against the source by hand), classification accuracy, duplicate hits against the 63 existing and 154 registry records, profile completeness, reviewer minutes per record, SEO page quality (would it deserve to be indexed?), claim test with a willing company.
4. **Nothing is published to production**; the batch stays "Internal research record" or a preview until you approve it after reading the accuracy numbers.
5. Decide the route to the first 1,000 from the measured minutes per record and the claim conversion.

## 14. Roadmap (re-ordered to your priority list; each step small and testable)

| Step | Content | Needs |
|---|---|---|
| 0 | Audit (this report), source terms, permission requests | your approval of this report |
| 1a | `ci_sources` + admin Sources screen; `directory_companies` new columns; Unclaimed label and "listed from public records" wording | approval to add columns in production |
| 1b | Import job engine: CSV/XLSX, preview, mapping, validation, NI duplicate check, history, rollback; MCA adapter widened to NIC 43 | approval |
| 1c | Review queue; publication states; correction/removal request | |
| 1d | Claim for directory companies (one engine), AI profile prefill, hand-off to verification Phase 1 | decisions from the verification document |
| 2 | State/city pages with minimum-content rule, sitemap index, Mission 1 Lakh landing page with real counts, share links and QR, Search Console | Search Console access |
| 3 | Association module and pages, EPC vendor invitation (counters only), referral tracking | association permissions |
| 4 | Awards intelligence (the awards table exists), LinkedIn post drafts for review | brand guidelines file (I have not found a "Tender Connect India LinkedIn brand guidelines" document in the repositories; please point me to it) |
| 5 | Sourcing service, managed RFQ, founding subscriptions | your pricing and payment decisions; **no payment collection built without approval** |
| 6 | Scale and a 100,000-row load test on a scratch database | |

## 15. Testing and deployment strategy

Unit tests for every pure rule (mapping, validation, hashing, duplicate decisions, minimum-content rule); an import test on a scratch database with a re-import that must change nothing; rollback test; load test with 100,000 synthetic rows on a scratch database (never the live one); every migration additive and `IF NOT EXISTS`; Vercel deploy only after approval; first imports run as dry-run previews on the real file, and nothing public is created without admin approval.

## 16. Decisions I need before building

1. Approve this report's direction (reuse NI identity; one claim engine; local processing; Contractor Intelligence under Admin).
2. Approve **Phase 0 outreach**: I can draft permission request letters for the PWD registration office, CPWD, BAI and CREDAI Tamil Nadu. Sending anything is yours to approve.
3. Approve additive columns on `directory_companies` and the new `ci_*` tables (production migration), when Phase 1a is ready.
4. Confirm that register rows may be stored as "Internal research record" with company name, register id, state, city and source only (no contacts).
5. Legal view on publishing business contact details (DPDP). Until then none is shown or used for outreach.
6. Where are the **LinkedIn brand guidelines**, and who reviews award posts?
7. Targets: the 8-category table is clear; confirm that "business-verified" counts follow the verification plan's Level 2 definition.
8. The open questions of the verification document still stand (rest of the specification, paid register lookups: none approved, existing Verified badges, evidence retention).

Not done and not started: any import, any publication, any e-mail or outreach, any paid API, any production migration, any change to Scale, Scale Plus or Sync.
