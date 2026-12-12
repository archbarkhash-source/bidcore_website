# Running Tender Connect on Vercel: setup details

Written from this repository's own configuration (`vercel.json`, `package.json`, `prisma/schema.prisma` and the code that reads each variable). It lists variable **names only**. Never put a value in this file or in Git.

## 1. What runs where

There is **one Vercel project** and it serves both the website and the web side of Tender Connect.

| Part | Address (path) | Notes |
|---|---|---|
| Website, directory, tenders, award results, admin | `www.bidcore.in` | Next.js 16 on Vercel |
| Contractor portal (answer an invitation, send a quotation, no software needed) | `/invite/[token]` | 6-digit code to the invited e-mail address |
| Tender Connect web workspace | `/workspace` | member sign-in with an e-mail code |
| Tender Connect account and link routes | `/api/tender-connect/*` | |
| Gateway used by the installed Tender Connect and BidcoreAI programs | `/api/software/*` | licence activation, directory cards, publish tender, files, invitations |
| Database | Neon Postgres, Singapore | functions run in Singapore (`sin1`, set in `vercel.json`) so they sit beside it |

There is no separate Tender Connect server to deploy. The desktop Tender Connect program talks to the website's gateway. The `Dockerfile` in the repository is for hosting somewhere other than Vercel; Vercel does not use it.

## 2. Vercel project settings

| Setting | Value |
|---|---|
| Git repository | `archbarkhash-source/bidcore_website`, production branch `main` (every push to `main` deploys) |
| Framework preset | Next.js |
| Install command | `npm install` (its `postinstall` runs `prisma generate`) |
| Build command | `npm run build` |
| Output directory | default |
| Node.js version | 20.9 or newer (Next.js 16 needs it; the Dockerfile uses 22) |
| Function region | `sin1` (already in `vercel.json`) |

## 3. Environment variables

Add these in Vercel, Project, Settings, Environment Variables. Set each for **Production**, and for **Preview** too if previews should work. A change takes effect on the next deployment.

### Required

| Name | What it is for |
|---|---|
| `DATABASE_URL` | Neon connection string, with `sslmode=require` (use the pooled one). Used by Prisma and by every raw-SQL table. |
| `SESSION_SECRET` | A long random string (32+ characters). Signs member sign-in, the admin cookie and invitation links. Changing it signs everyone out. |
| `ADMIN_USER_ID` | The admin's sign-in ID. |
| `ADMIN_PASSWORD_HASH` | Made on your own computer with `npm run admin:password`. Left unset, there is no admin: every admin address answers "not found". |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD` | Outgoing e-mail: sign-in codes, invitations, enquiries. The sender address is `SMTP_USER`. |
| `SMTP_PORT` | Optional, default 465. |
| `SMTP_SECURE` | Optional, default true. Set `false` for port 587 (STARTTLS). |
| `SMTP_FROM_NAME` | Optional, default "Bidcore". |

### For the links with the BidcoreAI software

| Name | What it is for |
|---|---|
| `WEBSITE_SYNC_SECRET` | The secret shared with the BidcoreAI server. It must be **identical on both sides**. Used for directory sync and the e-mail-verified hand-off. |
| `BIDCORE_API_URL` / `NEXT_PUBLIC_BIDCORE_API_URL` | Address of the BidcoreAI server's public API. |
| `PUBLIC_SITE_KEY` | Key sent to that API with each request. |
| `NEXT_PUBLIC_APP_URL` | Address of the BidcoreAI application. Default `https://app.bidcoreai.com`. |
| `SOFTWARE_LOG_SALT` | Salt used when the software gateway logs a request. |

### Optional

| Name | What it is for |
|---|---|
| `SITE_URL` | The website's own address in e-mail links. Default `https://www.bidcore.in`. Change it only if the address changes. |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Contact address shown on Pricing and Help. Default `info@bidcore.in`. |
| `DEMO_TO_EMAIL`, `SOFTWARE_TO_EMAIL` | Where demo requests and software requests are sent. |
| `NEXT_PUBLIC_US_SITE_URL` | Target of the country switch. |
| `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID` | SMS, only if SMS is switched on. |
| `GOOGLE_PLACES_API_KEY` | Company search when someone adds a company. |
| `TENDER_ALERT_SECRET` | Protects `POST /api/tender-alerts/run`. The caller sends it in the header `x-alert-secret`. |
| `SYNC_RETRY_KEY` | Protects `POST /api/contractor-sync/retry`. The caller sends it in the header `x-retry-key`. |

Note on the last two: nothing in the app calls them on a timer. They need a scheduler that can send a **POST with a custom header** (for example a cron-as-a-service). Vercel Cron only sends GET requests, so it cannot call them as they are.

## 4. Setting it up from nothing (owner actions)

1. **Neon:** create a project in the Singapore region and copy its pooled connection string into `DATABASE_URL`.
2. **Vercel:** Add New, Project, import the GitHub repository, keep the settings in section 2.
3. Add the variables from section 3, then deploy.
4. **Domains:** Project, Settings, Domains. Add `www.bidcore.in` and `bidcore.in` (make the bare domain redirect to `www`). At the DNS provider add the records Vercel shows for each.
5. **Database tables, once:** the Prisma tables (members, member companies, sign-up codes) are created by running `npm run db:push` on your computer with `DATABASE_URL` pointing at the new database. All other tables (tenders, invitations, awards, reviews and so on) create themselves on first use.
6. Run the checks in section 6.

## 5. The separate address for the Tender Connect app (not built yet)

The plan in `docs/tender-connect-unified-platform-plan.md` (section 7) proposes serving the workspace from its own address. Recommended: `app.bidcore.in`, because the sign-in cookie then works on both addresses and nothing needs buying.

- **Owner steps:** in the Vercel project add the domain `app.bidcore.in`, then add the DNS record Vercel shows (normally a CNAME for `app`).
- **Development still needed:** a rule so that address serves only `/workspace/*` and the public pages stay on `www`, and the session cookie set for the shared domain. Today `/workspace` works on `www.bidcore.in`, so nothing is broken without this.
- **Decision needed first:** `app.bidcore.in` or `app.tender-connect-bidcore.in` (a different domain means signing in again, because cookies do not cross domains).

## 6. Checks after a deployment

1. `https://www.bidcore.in/` and `/tenders` load (HTTP 200).
2. Sign in on `/login`: the e-mail code arrives (this tests `SMTP_*` and `DATABASE_URL`).
3. `/admin` accepts the admin ID and password (tests `ADMIN_*` and `SESSION_SECRET`).
4. Send a test invitation from Tender Connect, open it from the e-mail in a private window and answer it.
5. In the function logs the region is `sin1`; a first page load is under a second.
6. From the desktop program: activate a licence and sync the directory (tests `WEBSITE_SYNC_SECRET`).

## 7. Cautions

- **Never commit `.env`.** The local `.env` of this project points at the **live** database and the live mail account. Running scripts, tests that write, or `db:push` from that folder changes live data.
- Keep a second copy of the secrets (a password manager). A lost `SESSION_SECRET` is easy to replace, a lost `WEBSITE_SYNC_SECRET` must be changed on the BidcoreAI server at the same time.
- After changing a variable, redeploy: Vercel applies it only to new deployments.
