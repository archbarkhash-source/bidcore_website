# Bidcore.in and Tender Connect for Windows: how they connect (v0.2.2 work, not released)

Status 13 December 2026. The website part is live. The program part is built into an unsigned v0.2.2 installer that is **not released and not submitted to Microsoft**.

## 1. The idea

Bidcore.in is the public network (company profiles, public tenders, invitations, quotations). Tender Connect for Windows is the professional workspace. They talk only through
`https://www.bidcore.in/api/software/...`, with the access token the program gets when it activates (licence or trial, per computer). The program never talks to any other server.

```
Tender Connect (Windows)  --token-->  www.bidcore.in /api/software/*  -->  site_tenders, directory_companies, tc_* tables (Neon)
```

## 2. The connections

| Need | Website (`bidcore-website`) | Program (`bidcoreai`) |
|---|---|---|
| Public tenders in Find Opportunities, same as the website | `GET /api/software/public-tenders`, `GET /api/software/public-tenders/<slug>` (`src/lib/site-tenders.ts`, the same functions the `/tenders` pages use) | `bidcore_invites.public_tenders / public_tender`, routes `/api/india/bidcore-invites/public-tenders[/<slug>]`, screen Find Opportunities > From bidcore.in |
| Open a tender from the website | button "Open in Tender Connect" opens `tenderconnect://tender?slug=<slug>` | the installer registers `tenderconnect://`; `src/lib/deeplink.js` checks the address; `main.js` opens `/opportunities?opp=public&site=<slug>` |
| Open the exact company | `tenderconnect://company?slug=<slug>&name=<name>` | opens Contractor Network > Bidcore.in network on that company: `/network?tab=bidcore&company=<slug>`, `contractor-network?slug=<slug>` |
| Invitations inside the program | `GET /api/software/received?cursor=`, `GET /api/software/received/<invitationId>/files/<fileId>?chunk=n` | `bidcore_invites.sync_received`, table `received_invitations` (migration 0278), screen Find Opportunities > Invitations |
| Connect the program to the member's account | page `/connect-program` (works while the web app is "Coming soon"); API `POST /api/tender-connect/link` | program screen "Connect to the website" asks `POST /api/software/link-code` |

## 3. API contracts (all need `Authorization: Bearer <program token>`)

Common answers: `401 NO_TOKEN` (missing, wrong or expired token: the program activates again once and retries), `403 NOT_INCLUDED` (a program without tender invitations), `429 RATE_LIMITED`.
Every call is logged (`software_api_log`) with the activation, never the token.

**GET /api/software/public-tenders** `?q&category&state&city&status&sort&page&page_size` (page_size at most 30, hourly limit 200 for list and detail together)
-> `{items:[{slug,title,reference_no,organization,category,state,city,location,value_inr,summary,closing_date,status,submission_mode,published_at,amendment_count,url}], total, page, page_size, pages}`

**GET /api/software/public-tenders/<slug>** -> the same fields plus `eligibility, clarification_deadline, site_visit_date, closing_time, bid_security, etender_url, official_url, required_documents`.
`400 BAD_REQUEST` for a malformed slug, `404 NOT_FOUND` for a tender that is not listed (including a deleted one), `503 UNAVAILABLE` when the website cannot read its data.

**GET /api/software/received** `?cursor=` (120 an hour) -> `{items:[{invitationId, companyId, companyName, status, answer, answeredAt, viewedAt, receivedAt, expiresAt, bids, lastBidAt, tender:{id,title,packageNumber,project,trade,location,description,inviterCompany,inviterName,currency,dueAt,status,bidForm,files:[{id,name,mime,size,sha256,chunks}]}, portalUrl}], cursor, more}`.
Items are the invitations whose `company_key` is a directory company linked to the caller's company account (`tc_account_company`), changed after `cursor` (`updated_at`, `id` order). `400 BAD_CURSOR` for a cursor the server did not make.
No e-mail address, link token or other bidder's quotation is ever in the answer. Invitations still `pending` (not yet e-mailed) are not shown.

**GET /api/software/received/<invitationId>/files/<fileId>?chunk=n** (600 an hour) -> raw bytes of one piece (at most 4 MB). `404` unless the invitation is addressed to the caller's company and the file is one of that tender's documents.

## 4. Synchronisation workflow (program side)

1. A background worker (every 15 minutes, first run 20 seconds after start) and the "Check now" button call `sync_received`, after `sync_responses` and the directory update.
2. It reads `/api/software/received` page by page from the stored `received_cursor` (kept in `License\network.json`), upserts each item into `received_invitations`
   (unique on the website's invitation id: running it twice, or from two computers of one company, never makes a second row), then saves the new cursor.
3. A tender the sender changed adds an entry to `versions` (the earlier state) and `history`; nothing is overwritten. A document the sender removed stays on this computer, marked "removed by the sender".
4. Documents (15 MB each at most) are copied piece by piece into `uploads\received\<invitationId>\` and the SHA-256 is checked. One that fails is retried at each update, up to 5 times.
5. Answers and quotations are still made on bidcore.in (the e-mailed link). Their result comes back with the next update (`answer`, `bids`, history).

**POST /api/software/my-tenders** `{local_id, tender}` (60 an hour) puts one of the program's own public tenders on bidcore.in (insert or refresh) -> `{online, slug, url}`.
**GET /api/software/my-tenders/<local_id>** -> `{online, slug, url}`. **DELETE** takes it off (the row stays, marked withdrawn by its owner).
Only the public fields are kept (title, reference, organisation, category, place, value, summary, closing date, eligibility, required documents, document NAMES, the bid form structure, e-tender and official links that are http/https); everything else is dropped.
A row is keyed by company account + computer + local id, so a caller can only read, change or withdraw its own. Live tenders per company: 200 (licence), 5 (trial) (`403 LIMIT`). A tender the website admin withdrew cannot be re-published by the program (`403 TAKEN_DOWN`).
The program uses this when it has a licence or trial and no developer database connection (`backend/website_publish.py`, mode "gateway"); the "cannot publish to Bidcore.in yet" banner appears only when it has neither.

## 5. Access control

* A program sees only: public tenders (public data), invitations addressed to its own company account's directory companies, documents of those tenders, company cards without contact details.
* Local: every signed-in user of the program sees the company's invitations (the data folder is shared by Windows users, as for the rest of the program).
* The `tenderconnect://` address is untrusted input: only `tender` and `company` with a plain slug are accepted, and the program builds its own page path.

## 6. Test results

See section 8, filled in after the tests.
