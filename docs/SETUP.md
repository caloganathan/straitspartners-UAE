# Setup: accounts, secrets and first deploy

Nothing here has been done for you: it needs your Cloudflare, Zoho and GitHub accounts. Never paste a secret into chat, an issue or a commit. Secrets live only in Cloudflare (`wrangler secret put`) and in GitHub if a workflow needs one.

Prerequisites: Node 22.12 or newer (24 recommended), npm, a Cloudflare account, admin access to the Zoho CRM on the India data centre (`zoho.in`).

## 1. Cloudflare resources

```bash
npm ci
npx wrangler login
npx wrangler d1 create straitspartners-leads
```

Copy the returned `database_id` into `wrangler.jsonc` (replace the zero placeholder), then apply the schema:

```bash
npx wrangler d1 migrations apply straitspartners-leads --remote
```

The database holds only a delivery queue for leads the CRM could not accept yet, a cached Zoho access token and rate-limit counters. Rows are deleted on delivery; dead rows after 30 days.

Cron triggers (retry every 15 minutes) need the Workers paid plan. Without it, remove the `triggers` block from `wrangler.jsonc`; queued leads will then be retried only by hand. See `docs/free-tier-check.md`.

## 2. Turnstile (bot check)

Create a Turnstile widget for `straitspartners.in` (and the preview host while testing). Then:

```bash
npx wrangler secret put TURNSTILE_SECRET
```

Set the public site key as a build variable `PUBLIC_TURNSTILE_SITE_KEY` (Workers Builds, or `.env` for a local build). The site key is public by design.

## 3. Zoho CRM API (India data centre)

Follow `docs/ZOHO-SETUP.md` to create a Self Client and obtain a refresh token with the scope `ZohoCRM.modules.leads.CREATE`. Then:

```bash
npx wrangler secret put ZOHO_CLIENT_ID
npx wrangler secret put ZOHO_CLIENT_SECRET
npx wrangler secret put ZOHO_REFRESH_TOKEN
npx wrangler secret put ZOHO_MAIL_ACCOUNT_ID   # enables the email copy of each enquiry to connect@
```

The endpoints in `wrangler.jsonc` are `accounts.zoho.in` and `www.zohoapis.in`. If the Zoho account is on another data centre, change both.

## 4. Other secrets

```bash
npx wrangler secret put IP_SALT              # any long random string; hashes IP addresses for rate limiting
npx wrangler secret put ALERT_WEBHOOK_URL    # optional: a webhook that emails the team when a lead cannot be delivered
npx wrangler secret put ALERT_WEBHOOK_SECRET # optional: shared secret sent in X-Webhook-Secret
```

Alert payloads never contain personal data.

## 5. Content editor (Decap CMS)

1. In GitHub, create an OAuth App. Homepage URL: `https://straitspartners.in`. Callback URL: `https://straitspartners.in/api/callback`.
2. `npx wrangler secret put GITHUB_OAUTH_CLIENT_ID` and `GITHUB_OAUTH_CLIENT_SECRET`.
3. In Cloudflare Zero Trust, add an Access application for `straitspartners.in/admin*` that allows only named editors.
4. Open `/admin/`. Editors sign in with GitHub; each change becomes a pull request that must pass CI.

## 6. First deploy to a preview

```bash
npm run validate
npx wrangler deploy
```

The Worker is served on its `workers.dev` address. Smoke test, in this order:

| Check | How |
| --- | --- |
| Health | `GET /api/health` returns `{"ok":true}` |
| Redirects | `node scripts/test-redirects-live.mjs https://<preview-host>` reports 0 failures |
| Lead form | Submit the Contact form; a Lead appears in Zoho CRM with source, page and consent time in the description |
| Failure path | Temporarily revoke the CRM secret, submit a form, see the lead queued in D1, restore the secret, wait for the cron run, see the lead arrive |
| Headers | Response headers include CSP, HSTS and `X-Frame-Options: DENY` |

While the site runs on `workers.dev`, `ENVIRONMENT=production` still applies: form posts are accepted when their `Origin` is the host that received them, so the preview works without changes. The Turnstile widget must list the preview host.

## 7. Google Analytics 4, Search Console and Bing

Set these as build variables (Workers Builds environment, or `.env` for a local build). Each is optional; nothing loads from Google until `PUBLIC_GA_ID` is set.

| Variable | Value | Effect |
| --- | --- | --- |
| `PUBLIC_GA_ID` | GA4 measurement id, `G-XXXXXXXXXX` | Loads gtag.js after the page is idle, with Consent Mode v2 (analytics denied until the visitor accepts) and the consent banner |
| `PUBLIC_GSC_VERIFICATION` | Search Console HTML-tag token | Adds `google-site-verification` to every page. A Domain property verified by DNS is better and needs no tag |
| `PUBLIC_BING_VERIFICATION` | Bing Webmaster token | Adds `msvalidate.01` |

In GA4, mark these events as key events (conversions): `generate_lead`, `finder_complete`, `whatsapp_click`, `phone_click`. Other events sent: `finder_start`, `email_click`, `book_call_click`, `zoho_signup_click`. Link GA4 to Search Console.

The old WordPress site had MonsterInsights installed but no Analytics property connected, and no Search Console verification code, so there is no previous tag to carry over.

## 8. Cut-over

Follow `docs/CUTOVER.md`. After the domain is live, `.github/workflows/post-deploy.yml` sends changed addresses to IndexNow after each merge to `main`. The key file is `public/6c1db991afb2491fe6eb9d41f2b3bbf8.txt` (public by design); do not generate a second one. To resubmit the whole sitemap, run that workflow by hand.

## 9. Cloudflare challenge and the nightly check

The `straitspartners.in` zone answers Cloudflare's managed challenge (`403`, response header `cf-mitigated: challenge`, page title "Just a moment...") to some callers, including GitHub Actions runner IPs. The site's own Worker only ever returns `403` for `POST /api/lead` (the CSRF check), so a `403` on a page request is the edge, not the application.

How to tell the two apart in a report: a challenge carries the `cf-mitigated: challenge` header and the body title is "Just a moment..."; the live scripts now print exactly that instead of a bare "expected 200, got 403". Static paths (`robots.txt`, `favicon.ico`, images) and verified crawlers (Googlebot, bingbot) can pass while page paths and `/sitemap.xml` are challenged, so a partly green run is normal under a challenge.

The nightly therefore picks its host before it starts: `scripts/live-check-host.mjs` probes the public host and, only if it is challenged, falls back to the Worker's own `workers.dev` host, which serves the same active deployment and keeps the production canonical URL. If both are challenged the nightly fails, because that is a real problem.

To change the zone so the public host stops challenging callers, use the Cloudflare dashboard: **Security > Settings > Security Level** (or the **Under Attack Mode** quick action on the zone overview). The rule and its scope are not visible from the repository.

## 10. Workers Builds: production and preview builds

Two commands, two different failure modes. Which preview model a Worker is on is visible in the check's URL: the new Worker Previews model is `/production/previews/<branch>/builds/<id>`, the old model is `/production/builds/<id>`.

| Build | Command | Runs on |
| --- | --- | --- |
| Production | `npx wrangler deploy` | merges to `main` |
| Preview | `npm run preview:build` (that is `npx wrangler preview`) | every other branch |

`wrangler.jsonc` carries a `previews` block, because `npx wrangler preview` aborts without one ("Your Wrangler configuration is missing a `previews` block"). Previews do not inherit production settings, so the block repeats the variables and the D1 binding. A `previews` block does not affect `wrangler deploy` or `wrangler versions upload`.

If the Worker is still on the old preview model, the one-time switch is in the dashboard: **Workers & Pages > straitspartners-web > Settings > Builds**, then in the **Set up Worker Previews** banner choose **Set up**, review the Preview command it offers (`npx wrangler preview`), and choose **Switch to Worker Previews**. The switch cannot be reversed, and it replaces the Preview command, so set it to `npm run preview:build` if you want the repo to own the command.

Until then the old model can be worked around with the Preview command `env -u WRANGLER_CI_MATCH_TAG npx wrangler versions upload`: Workers Builds sets `WRANGLER_CI_MATCH_TAG` to a script tag that belongs to no Worker, and wrangler's upload check can then never match, which is the "the name in your wrangler.jsonc file must match the name of your Worker" error. The `env -u` prefix removes the variable, so the check is skipped.

## Local development

```bash
cp .dev.vars.example .dev.vars   # never commit .dev.vars
npm run build
npx wrangler d1 migrations apply straitspartners-leads --local
npm run preview                  # http://127.0.0.1:8788
```

`npm run dev` runs the Astro dev server without the Worker (no redirects or API).
