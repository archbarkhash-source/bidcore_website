# Google Search Console for bidcore.in

Two separate jobs. Part A (submit the sitemap) needs no code and no cost. Part B (show clicks and impressions on the admin SEO page) is optional, free, and does nothing until you set two environment values.

Nothing here uses a paid service. If Google Cloud ever asks you to enable billing during Part B, stop and do not continue.

## A. Add the site and submit the sitemap

1. Open <https://search.google.com/search-console> and sign in with the Google account that should own the site's search data.
2. **Add property**. Choose **Domain** and type `bidcore.in`. This covers `www.bidcore.in`, `bidcore.in`, http and https together.
   - Google shows a TXT record. Add it at wherever the DNS for `bidcore.in` is managed (the registrar or the DNS host), then press **Verify**. DNS changes can take from a few minutes to a few hours.
   - If you prefer not to touch DNS, choose **URL prefix** with `https://www.bidcore.in/` instead; Google then offers other ways to verify (an HTML tag or file), which need a small change to the website.
3. In the left menu open **Sitemaps**. Under "Add a new sitemap" type `sitemap.xml` and press **Submit**.
   - The address is `https://www.bidcore.in/sitemap.xml`. Status should become **Success**, with the number of discovered pages (about 200 at the start of the directory work; it grows with the directory).
   - Submit only this one. When the sitemap grows past 40,000 addresses it turns itself into an index of `/sitemaps/1.xml`, `/sitemaps/2.xml` ... and Google follows the index, so nothing has to be resubmitted.
4. After a few days open **Pages** (Indexing). Expect:
   - Directory pages with three or more companies move to "Indexed" over days to weeks (Google decides, not the sitemap).
   - Pages with one or two companies show as "Excluded by 'noindex' tag". That is intended: they work for visitors and join the sitemap by themselves when a third company is listed.
5. Optional: **URL inspection**, paste for example `https://www.bidcore.in/contractors/maharashtra`, then **Request indexing**, for a handful of the main pages. It is not needed for the rest.

## B. Show Search Console numbers on the admin SEO page (optional)

The admin page (`/admin/seo`) reads four numbers per page set (clicks, impressions, click rate, average position) for the last 28 days plus the best directory pages and search queries. It only reads; the access it asks for is `webmasters.readonly`.

1. Open <https://console.cloud.google.com/> with the same Google account and create a project (any name, for example `bidcore-seo`). No billing is needed.
2. **APIs & Services > Library**, search **Google Search Console API**, press **Enable**.
3. **IAM & Admin > Service accounts > Create service account**. Name it `bidcore-seo-reader`, skip the optional role and user steps, press **Done**.
4. Open the new service account, **Keys > Add key > Create new key > JSON**. A `.json` file is downloaded. It is a password: do not e-mail it, do not put it in the website's code or in a Git repository.
5. Copy the service account's e-mail address (it looks like `bidcore-seo-reader@bidcore-seo.iam.gserviceaccount.com`).
6. Back in Search Console, choose the property, **Settings > Users and permissions > Add user**. Paste that e-mail and give it **Restricted** permission (read only).
7. In Vercel (the bidcore.in project) open **Settings > Environment Variables** and add, for **Production**:
   - `GSC_SERVICE_ACCOUNT` = the whole contents of the downloaded `.json` file (paste it as it is).
   - `GSC_SITE_URL` = the property exactly as Search Console names it: `sc-domain:bidcore.in` for a Domain property, or `https://www.bidcore.in/` (with the final slash) for a URL-prefix property.
8. Redeploy (Deployments > the latest > Redeploy), or push any commit.
9. Sign in to the admin area and open **SEO pages**. The **Search Console** section shows the numbers. Google's data runs about two days behind, and a new property has nothing to show for the first days.
10. Delete the downloaded `.json` file from your computer once it is saved in Vercel.

To disconnect: delete the two variables in Vercel (the section goes back to "Not connected"), and optionally disable or delete the key in Google Cloud.

### If the section shows an error

- *"refused the request (403)"*: the service account's e-mail is not a user of the property, or `GSC_SITE_URL` does not match the property name exactly (Domain property: `sc-domain:bidcore.in`).
- *"did not accept the service account"*: the key was disabled or deleted, or the pasted JSON is incomplete. Create a new key and paste it again.
- *"is not the JSON key file of a service account"*: `GSC_SERVICE_ACCOUNT` holds something other than the whole JSON file.
- No error but zeros: the property is new, or the last 28 days have no search traffic to `/contractors/` yet.

## How the sitemap stays current

`/sitemap.xml` is rebuilt from the database at most once an hour (and the directory's counts are refreshed every ten minutes). A state, city, trade or combination is added when it reaches three listed companies and drops out if it falls below. No page has to be created by hand. The admin SEO page shows how many addresses and files the sitemap has.
