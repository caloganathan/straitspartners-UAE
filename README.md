# straitspartners.ae (UAE site)

Source for `straitspartners.ae`: the UAE website of Straits Partners, in English with key pages in Arabic. An Astro static site served by one Cloudflare Worker (`straitspartners-ae`) that also runs the enquiry endpoint (Zoho CRM and email), the lead retry queue and the security headers.

Status: **draft, not yet deployed.** Before launch: native Arabic review, UAE counsel review of the privacy policy, partner approval, and the go-live checklist in [`docs/UAE-SITE.md`](docs/UAE-SITE.md) section 6.

Split out on 18 Dec 2026 from `caloganathan/straitspartners-v3` (the India site). Shared code (Worker, layouts, build scripts) is a copy, so a fix in one repository must be copied to the other by hand.

## Commands

| Command | What it does |
| --- | --- |
| `npm ci` | Install dependencies (Node 22.12 or newer; 24 recommended) |
| `npm run dev` | Astro dev server |
| `npm run build` | Redirect table, site, post-build checks, Arabic bidi step |
| `npm run validate` | Secrets, content rules, type check, build, built-site checks, banned terms, partner claims, unit tests |
| `npm run preview` | Serve `dist/` with the real Worker at http://127.0.0.1:8788 (copy `.dev.vars.example` to `.dev.vars` first) |
| `npm run test:e2e` | Playwright (desktop and mobile) with axe accessibility checks (run `npx playwright install chromium` once) |
| `npm run test:header` | Header layout check at 20 widths after a build: fails on overlap, off-screen controls, sideways scroll (needs Chrome; see `docs/DESIGN.md`, Header) |
| `npm run lighthouse` | Lighthouse CI against the preview (needs Chrome) |
| `npm run deploy` | Build, refuse if the Turnstile site key is missing, `wrangler deploy` |

## Gates (all must pass before a push to `main`; CI runs them on every pull request)

| Gate | Command | Pass mark |
| --- | --- | --- |
| Secret scan | `npm run test:secrets` | 0 problems |
| Content rules | `npm run test:content` | 0 problems |
| Type check | `npm run check` | 0 errors |
| Build | `npm run build` | Completes |
| Built-site checks (hreflang en/ar, no email, `mailto:` or `tel:` in any page) | `npm run test:dist` | 0 errors |
| Banned terms, partner claims | `npm run test:banned`, `npm run test:claims` | 0 problems |
| Unit tests | `npm test` | All pass |
| Browser and accessibility | `npm run test:e2e` | 0 failures |
| Lighthouse | `npm run lighthouse` | Budgets in `lighthouserc.json` |

## Deploy

1. Go-live checklist: [`docs/UAE-SITE.md`](docs/UAE-SITE.md) section 6 (D1 database id in `wrangler.jsonc`, secrets, Zoho account, Turnstile key, custom domain).
2. Build with the Turnstile site key set, then deploy: `PUBLIC_TURNSTILE_SITE_KEY=<site key> npm run deploy`.

Cloudflare Workers Builds can instead deploy on every push to `main`: build command `npm run build`, deploy command `npx wrangler deploy`, with `PUBLIC_TURNSTILE_SITE_KEY` set as a build variable.

## Layout

```text
docs/                 UAE-SITE (start here), SETUP, ZOHO-SETUP, DESIGN, CONTENT-GUIDE
redirects/            redirect-map.csv (header only: new domain, no legacy URLs)
src/content/          products/, services/, articles/ (Markdown with typed front matter)
src/pages/            English routes; src/pages/ar/ for the Arabic pages
src/lib/site.ts       company facts for the UAE site: single source
src/lib/ar.ts         every Arabic string, for native-speaker review
src/styles/           global.css (tokens), gulf.css (UAE look, Arabic type, RTL)
worker/               lead endpoint, Zoho client, retry queue, security headers, migrations
scripts/              validators, build helpers, Arabic bidi step, live tests
tests/                unit tests and Playwright specs
seo/uae/              AEO findings and the question-to-answer map
```

## Rules that matter

* Never invent facts. Vendor and regulatory claims cite the source page with a review date.
* No prices, superlatives, client names or unconfirmed statistics. The build fails if they appear.
* The enquiry inbox is never published: no email address, `mailto:` or `tel:` link in any page. Contact is the form and WhatsApp.
* One entity per site. Backups and secrets never enter git.

See [`docs/CONTENT-GUIDE.md`](docs/CONTENT-GUIDE.md).
