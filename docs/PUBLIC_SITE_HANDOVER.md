# Bharat Patni Astrologer public website

The public site is a pre-rendered English and Hindi website on Firebase Hosting project `astrology-automation`, site `bharat-patni-public`. Its source is `scripts/build-public-site.cjs`, plus the browser assets and generated pages in `public-site/`. The public site has no package installation step or runtime secrets. Its celestial wheel uses CSS perspective and depth with a small local JavaScript enhancement. CSS supplies the static composition, including for reduced-motion and slow-refresh devices.

## Build and verify

From the repository root in PowerShell:

```powershell
node scripts/build-public-site.cjs
.\firebase.cmd hosting:channel:deploy redesign-20261203 --expires 7d --project astrology-automation --config firebase.public-site.json --non-interactive
node tests/public-site.cjs <preview-url> <optional-screenshot-directory>
```

The portrait files are committed as optimized WebP assets. To update them, pass the original portrait to `scripts/build-public-portraits.py` with Python and Pillow. The script makes responsive sizes, a thumbnail and the Open Graph image. Keep the original outside the deployment directory.

The checks use Playwright with installed Chrome. Set `PUBLIC_BROWSER=msedge` for Edge. The iPhone screenshot uses Chrome device emulation. The checks cover both languages and 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 pixel layout widths.

## Release and rollback

After validating the preview, clone its exact Firebase Hosting version to the live channel:

```powershell
.\firebase.cmd hosting:clone bharat-patni-public:redesign-20261203 bharat-patni-public:live --project astrology-automation --non-interactive
```

Run the same browser checks against `https://www.bharatpatni.com/`. Verify the apex HTTP 301 preserves the requested path and returns the canonical HTTPS hostname. The default Firebase Hosting URL is also available. The release affects the public Hosting site only.

For a content rollback, select the previous release in the public site's Firebase Hosting release history and choose **Roll back**. The pre-change files, full Hostinger DNS export and original Firebase custom domain settings are in `D:/Astro/operations-backups/public-site-before-20261203-210416/`. Domain routing is managed separately through Firebase custom domains. Hostinger remains authoritative for DNS.

## Bookings, payments and contact

Bookings and My Account are served at `https://www.bharatpatni.com/account/`. Office-issued payment requests opened from My Account use `/pay/`. Existing Firebase identity, customer API and transaction verification are reused. Browser sign-in state is origin-specific, so customers who used the older portal must sign in on www once.

The public build generates the customer views and web assets using `scripts/build-public-customer.cjs`. The booking and account interface supports English and Hindi. Birth Time Rectification, Critical Illness Support and Child-birth Time Enquiry use the office enquiry path. Customer feedback is submitted at `/account/#feedback` by a signed-in customer with a verified email. An active owner or admin with a verified email can review it at `/account/#feedback-review`. Selecting **Approve and publish** publishes the text and display name only when the customer gave permission. Private feedback stays in the office queue. The homepage reads the approved public projection.

The homepages select the current date in Asia/Kolkata from the Mumbai Panchang dataset copied from `https://app.bharatpatni.com/data/panchang-2026.json`. For an updated or new-year office calendar, copy its verified `panchang-YYYY.json` into `public-site/assets/` and redeploy. Dates without a source entry show an unavailable message.

## Maintenance

Update service and legal text in both languages in the generator, regenerate the pages and rerun the checks. Keep the public pages and the linked customer portal's terminology and behaviour aligned. Check the Firebase custom-domain certificate status, Search Console reports and the sitemap after changes that affect routing.

The feedback service is deployed separately with `.\firebase.cmd deploy --only functions:public-site --project astrology-automation --config firebase.site-functions.json --non-interactive`. The popup chat uses bilingual site answers for common questions. Typed AI questions use the dedicated `publicSiteChat` function, a billing-disabled Gemini project and the server-only `PUBLIC_CHAT_GEMINI_KEY` secret. Visitors can use AI chat without an account after giving consent. The browser keeps the last four conversation turns for follow-up questions and sends them to Gemini with each request. The API stores usage counters, not conversation text. The website enforces per-browser-session and site-wide daily usage limits.

## Website management

Open **Website management** from Client & Operations in the office dashboard, or go directly to `https://app.bharatpatni.com/website.html`. The module reuses Firebase sign-in and allows only active owners and admins with verified email to read or change office data.

- **Enquiries & callbacks** includes the form details, requested service, callback preference, status and office note. The public form returns a reference and saves the request in the office queue. Follow-up calls are made by the office.
- **Blog posts** accepts a title and article body in English, Hindi or both. Save a draft, publish or return a published post to draft. Drafts are private. The public Blog page renders the authored language and uses the available language when a translation is missing.
- **Testimonials** shows the pending queue and published entries. Approval requires customer publication consent. An office reviewer can also unpublish a testimonial.

The website service deploys independently with `.\firebase.cmd deploy --only functions:public-site:websiteDesk --project astrology-automation --config firebase.site-functions.json --non-interactive`. Public Hosting uses the public-site preview workflow. To deploy the office module, run `node scripts/deploy-website-desk.cjs preview` from the repo root. Test the preview before running `node scripts/deploy-website-desk.cjs promote`. The script retains deployed office files and changes the dashboard navigation entry plus three module files. It checks the office site release version before promotion. The previous Hosting version is recorded for rollback.
