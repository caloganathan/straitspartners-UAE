# Content guide

## Non-negotiables (apply to every page and every edit)

| # | Rule |
| --- | --- |
| 1 | Never invent figures, clients, certifications, partner tiers, statistics, legal positions or dates. If it cannot be verified, leave it out and log it in `docs/REVIEW.md` |
| 2 | Every vendor-product claim is checked live on the vendor's own page when written. Put the URL in `sources` and set `dateReviewed`. Re-check every 90 days (the content check fails after 90) |
| 2a | Insights articles (owner, 21 Nov 2026): original content in our own voice. No external links, source labels or names of publications on the page, and no "Zoho states" phrasing. Every fact is still verified on its source when written and recorded in `seo/insights/<date>-research.md`; set `dateReviewed` |
| 3 | No superlatives about the company: no "best", "leading", "No. 1", "exclusive", "only partner", "top-rated", "world-class" |
| 4 | Rankings first: never change the slug of a published page or article. Every old URL has a tested 301 or a deliberate 410 in `redirects/redirect-map.csv` |
| 5 | One entity per site. Do not name other group companies, brands, offices, addresses or emails |
| 6 | Personal data never enters the repository, issues or prompts |
| 7 | No prices. Quotes are given in three parts (Zoho licence, implementation, annual maintenance), taxes extra |
| 8 | Vendor logos only from the vendor's official brand kit or supplied by the owner from the partner portal (see rule 12) |
| 9 | Founder identification and credentials appear once on the public site: in the Leadership section of `/about/`, exactly as `CA Loganathan Anandan, FCA · CISA · CDPSE · CFE`. Do not repeat the name or credentials in metadata, home-page copy, article bylines, llms.txt or structured data. "CPA" never appears |
| 10 | No emojis; no em dashes |
| 11 | Partner credentials are written exactly as: Zoho Authorized Partner, Zoho Finance Premium Partner, Zoho Creator Registered Partner. Positioning line (owner confirmation 16 Oct 2026, stated globally): "Zoho Authorised Partner and Zoho Finance Premium Partner" (`SITE.positioning`). "First and only" is not used until Zoho confirms it in writing (REVIEW B12) |
| 12 | Badges: official files only, unaltered, on white plates, never larger than our logo, kept in their own frame apart from Zoho app icons, English only. App icons: only from Zoho's branding kit (`public/brand/apps/`) |

## Voice

Plain, specific, calm. Short sentences. Say what we do and what the customer gets. Say "Zoho states" or "Zoho lists" when reporting a vendor claim, and link the source. Say when something depends on the plan or the region. Use British spelling ("customise", "organisation").

## Page recipe

1. `title` is the H1. `seoTitle` ends with ` | Straits Partners` and is at most 72 characters.
2. `description`: 120 to 160 characters.
3. `answer`: 40 to 80 words that answer the page's main question directly. It appears under the H1.
4. `keyFacts` (products): 3 to 6 facts, each from the vendor page.
5. `faq`: real questions with complete answers.
6. `sources` and `dateReviewed` for every vendor, legal or statistical claim.
7. Body: Markdown with H2 and H3 only (the template renders the H1). Internal links must resolve (checked).

## Banned terms

Checked in the content files and again in the built HTML (`npm run test:content`, `npm run test:banned`): reseller; any other group entity's name; CPA; leading, top-rated, No. 1, exclusive, unparalleled, world-class, cutting-edge, game-changer, "the best", premier, ultimate; "only partner"; 300+, 20+ Zoho, 7+ years, four countries; Singapore and Australia (not confirmed markets); currency amounts; placeholders; emojis; em dashes.

Zoho ERP was verified live on 04 Nov 2026 (launched in India on 23 Jan 2026, per Zoho's own blog at zoho.com/blog/erp/erp-software-for-india.html) and may now be named. Make no claims about its features or availability outside India without a cited Zoho source.

## Vendor facts checklist

Before writing a Zoho claim: open Zoho's own page for the product (use the India page where it exists); copy the exact feature name; phrase it as "Zoho states / lists / describes"; add the URL to `sources`; set `dateReviewed` to today. If the page returns 404, find the current page and replace the URL. Do not quote Zoho staff or reuse Zoho media.

## Editing through the CMS

Editors open `/admin/`, sign in with GitHub and edit; each change is a pull request that must pass CI. The article cover is generated automatically from the title. Product and service pages can be edited but not created in the CMS.
