# straitspartners.ae (UAE site)

DRAFT - for internal review. Partner review required before launch. Built 15 Dec 2026.

This repository holds the UAE site only. It was split out on 18 Dec 2026 from `caloganathan/straitspartners-v3`, where it had been built as a market overlay (`markets/ae/`). Code shared with the India site (Worker, layouts, build scripts) is now a copy: a fix made in one repository must be copied to the other by hand.

## 1. Commands

| Command | What it does |
| --- | --- |
| `npm ci` | Install dependencies (Node 22.12 or newer; 24 recommended) |
| `npm run dev` | Astro dev server |
| `npm run build` | Redirect table (empty: new domain), site, post-build checks, Arabic bidi step (`scripts/market-postbuild.mjs`) |
| `npm run validate` | Secrets, content, type check, build, built-site checks (UAE mode), banned terms, partner claims, unit tests |
| `npm run preview` | Serve `dist/` with the real Worker at http://127.0.0.1:8788 (copy `.dev.vars.example` to `.dev.vars` first) |
| `npm run test:e2e` | Playwright, desktop and mobile, with axe accessibility checks (English and Arabic pages) |
| `npm run lighthouse` | Lighthouse CI against the preview, including `/ar/` |
| `npm run deploy` | Build, refuse if the Turnstile key is missing, `wrangler deploy` (after section 6) |

## 2. Where things are

| Path | Role |
| --- | --- |
| `src/lib/site.ts` | UAE config: origin, languages, address, WhatsApp, nav, EN/AR page pairs |
| `src/lib/ar.ts` | Every Arabic string on the site, in one file, for native-speaker review |
| `src/pages/ar/**` | Arabic pages: home, services, Zoho in the UAE, about, contact, thank-you |
| `src/styles/gulf.css` | UAE look: palette, Arabic typography (IBM Plex Sans Arabic), RTL fixes |
| `scripts/market-postbuild.mjs` | Wraps Latin runs inside Arabic text in `<bdi dir="ltr">` so brand names and bracketed English terms keep their order |
| `scripts/validate-dist.mjs` | Built-site checks in UAE mode: hreflang en/ar pairs, no email, `mailto:`, `tel:` or `straitspartners.in` in any page |
| `wrangler.jsonc` | Worker `straitspartners-ae`, assets from `dist/`, D1 `straitspartners-leads-ae`, `CAREERS_ENABLED=false` (no `/api/apply`, no careers digest) |
| `redirects/redirect-map.csv` | Header only: the domain is new, so there are no legacy URLs to redirect |

## 3. What makes it read as a Gulf site

| Element | Where |
| --- | --- |
| Arabic hero inside the English home hero, plus a full `/ar/` site (right-to-left, mirrored layout, Arabic font: IBM Plex Sans Arabic 400 and 600, OFL; Noto Kufi Arabic dropped 18 Dec 2026 to save 124 KB; gradient headings pad their box so the dots below final yaa are painted) | `index.astro`, `pages/ar/`, `rtl.css` |
| Eight-point-star lattice motif, navy and gold UAE phase band | `gulf.css` |
| UAE VAT and e-invoicing positioning, phase table, data-location note | home, `/zoho-partner-uae/`, `/ar/zoho-partner-uae/` |
| WhatsApp as the primary channel (no `tel:` link, floating button, sticky bar) | header, footer, forms |
| Language switch on every page; `hreflang` en / ar / x-default pairs; sitemap alternates; `og:locale` en_AE / ar_AE | `Base.astro`, `BaseAr.astro`, `sitemap.xml.ts` |
| Dubai correspondence address (c/o Kothai Consulting FZCO) shown as an address, not as a Straits Partners office or licence | footer, contact, about |

## 4. Owner instructions applied (15 Dec 2026)

| Instruction | Implementation | Enforced by |
| --- | --- | --- |
| Email only embedded in the contact form, never in plain text | No address, `mailto:` or schema email in any page, script or sitemap. Enquiries are delivered server-side to `MAIL_TO` in `wrangler.jsonc` | `validate-dist.mjs` market mode fails the build on any email pattern, `mailto:`, `tel:` link or `straitspartners.in` reference in `dist/` |
| WhatsApp +971 52 150 6786 | `SITE.whatsapp`; WhatsApp is the only direct channel | Entity check compares the number on the footer, contact page and `llms.txt` |
| Address | C/O Kothai Consulting FZCO, Office 208, PO Box 29583, Rawdat Al Wasl Building, Business Bay, Sheikh Zayed Road, Dubai, UAE. Correspondence only (owner, 21 Dec 2026): not a Straits Partners office or licence | Visible text only, labelled as a correspondence address. The Organization JSON-LD has no `PostalAddress` and no `ProfessionalService`/`LocalBusiness` type; `validate-dist.mjs` fails the build if either returns |
| Consultant wording (owner, 21 Dec 2026) | Neutral: no "in-house" or "internal consultants" claim (employment status not stated). Hero: "The same technical, financial and functional consultants stay with your project from scoping to go-live" | Home and About, English and Arabic |

## 5. Verification record

### 5.1 Arabic hero (two independent review rounds, as requested)

| Round | Method | Outcome |
| --- | --- | --- |
| 0 | Own proofreading | Fixed gender agreement, dual/plural forms, neutral wording for the founder text |
| 1 | Reviewer A: blind back-translation, no English source. Reviewer B: Gulf copy editor against the English source | Both returned NO-SHIP on the first H1 (dangling «بإتقان»). Fixed: H1 now «حلول Zoho والذكاء الاصطناعي لأعمالكم في الإمارات، منفّذة بإتقان.»; lead rewritten for parallelism; agentless passives in the team note rewritten; «تسمية» replaced by «تعيين»; «الإتاحة» by «التوفّر»; «Taxes extra» clarified |
| 2 | Two fresh reviewers on the post-fix text (blind back-translation and Gulf copy edit) | Both NO-SHIP on smaller points; decisions in section 5.2 |

Final hero text, `ar.ts` `HOME.hero`:

- H1: حلول Zoho والذكاء الاصطناعي لأعمالكم في الإمارات، منفّذة بإتقان.
- Lead: استشارات وتنفيذ ودعم للشركات الصغيرة والمتوسطة في الإمارات، مع تهيئة Zoho Books وفق متطلبات ضريبة القيمة المضافة والفوترة الإلكترونية في الإمارات، من شريك واحد يبقى معكم بعد بدء التشغيل.
- Buttons: احجز استشارة / استعرض خدماتنا

[Unverified] Reviewers were AI reviewers; none is a native-speaker professional. A native Gulf Arabic reviewer must sign off `ar.ts` before launch, in particular «وظيفي» (functional consultant) and the bracketed Arabic term for Accredited Service Provider (مزوّد خدمة معتمد), which could not be checked against the Ministry of Finance Arabic text.

### 5.2 Second-round result (final text, fresh reviewers)

Both second-round reviewers returned NO-SHIP on smaller points. Decisions:

| Point raised | Raised by | Decision |
| --- | --- | --- |
| «وظيفي» reads as "job/employment", not "functional consultant" | A (must-fix); B unsure | Applied: label is now «أعمال» (business). Both reviewers named it as the better term |
| «فريق داخلي» can be read as the client's own team | A (must-fix) | Applied: «فريق واحد من شركتنا في كل مشروع». Not worded as "employees": employment status of consultants is not confirmed |
| «لذا» causal link and «من البداية إلى النهاية» (reads as project timeline, not scope) | A and B | Applied: «فالفريق الذي يفهم نشاطكم وسير عملكم بصورة شاملة هو نفسه الذي يرافقكم في كل خطوة من خطوات التنفيذ» |
| «الفرق» for "people" | B | Applied: «الأفراد» |
| «الدفاتر الحسابية» | A and B | Applied: «الدفاتر المحاسبية» |
| H1 adds «حلول» not in the English | B | Not applied. «حلول» matches the site's own phrase "Zoho + AI solutions", and the first round showed the headline dangles without a noun. Open for native-speaker choice between «حلول ... منفّذة بإتقان» and «... على الوجه الصحيح» |
| «mid-size» is absorbed by «الصغيرة والمتوسطة» | B | Not applied: the English is itself redundant. Confirm with the client whether "mid-size" means more than SME |
| «في الإمارات» three times in the hero | A | Not applied: the English repeats "UAE" the same number of times and the second use qualifies VAT/e-invoicing |
| «وفق متطلبات ... الفوترة الإلكترونية» may imply a compliance guarantee | A | Not applied to the hero wording (it mirrors the English "set up for UAE VAT and e-invoicing"). Compliance scope is stated on the UAE page: the client's tax adviser confirms phase and filing decisions |
| «بعد بدء التشغيل» vs «بعد الإطلاق»; H1 full stop | A (optional) | Not applied; reviewer B accepted «بعد بدء التشغيل» |

Status: the edits above were made after the second round and were not re-reviewed by a third pair. They follow reviewer wording or the English source closely, but they count as [Unverified] until the native-speaker sign-off.

### 5.3 Facts on the pages

| Statement | Status | Source and note |
| --- | --- | --- |
| UAE e-invoicing is mandatory in phases: 1 Jan 2027 (revenue AED 50m or more), 1 Jul 2027 (below AED 50m), 1 Oct 2027 (government) | [Verified] against search results quoting Ministerial Decisions Nos. 243 and 244 of 2025 (issued 29 Sep 2025) and the repo's reviewed article dated 27 Nov 2026 | Ministry of Finance page itself was not reachable from the build environment. Re-check on mof.gov.ae before launch |
| Accredited Service Provider appointment by 31 Mar 2027 (phases 2 and 3) | [Unverified] | One search source; the repo article gives 30 Oct 2026 for the earlier phase. Dates have moved before. Confirm on mof.gov.ae |
| Zoho data centres in Dubai and Abu Dhabi announced 13 Jan 2026 | [Unverified] | Cited to the Zoho Corporation / ManageEngine announcement page, which was blocked in this environment. Page text says availability differs by app and plan |
| Zoho Books supports UAE VAT and e-invoicing integration | Not claimed as a vendor claim | Search snippets only. The product page states set-up work we do, not Zoho features. Verify on zoho.com/ae before adding any vendor claim |
| Federal Decree-Law No. 45 of 2021 (personal data protection) cited in the privacy policy | [Verified] as the PDPL by multiple law-firm sources; executive regulations status [Unverified] | Privacy policy needs UAE counsel review |
| Partner badges and wording (Authorised, Finance Premium, Creator Registered) | Carried over from the reviewed India site | Badge names are never translated |

### 5.4 Home page review (21 Dec 2026)

| Item | Change |
| --- | --- |
| Offices vs "Dubai" headline | Copy says UAE clients are served from the offices in `SITE.offices`, with a Dubai correspondence address. Arabic office names come from `officesAr()` in `ar.ts` (build fails if an office has no Arabic name) |
| Schema | Organization only, no address (see section 4) |
| Arabic "تشغيلي" role | «العمليات والموارد البشرية» (reads as HR) replaced by «العمليات والمستخدمون وتبنّي النظام». [Unverified] pending native-speaker sign-off |
| English pricing FAQ | "Taxes are extra" replaced by "Prices exclude UAE VAT" (matches the Arabic) |
| Hero headline gradient | Restarts on each line and blends in OKLCH, so the grey-brown midpoint no longer falls on "Dubai" |
| Arabic team title | 0.95rem, no letter spacing (it was sized for English small capitals) |
| Meta descriptions | English 150, Arabic 151 characters; both name Dubai |
| E-invoicing dates | Go-live dates match EY, Deloitte and KPMG (Ministerial Decisions 243 and 244 of 2025). [Unverified] 31 Mar 2027 provider deadline and the Phase 1 provider deadline: mof.gov.ae was not reachable from the build environment. Check the Ministry PDF before deploy |

## 6. Go-live checklist (owner)

| # | Step | Note |
| --- | --- | --- |
| 1 | `npx wrangler d1 create straitspartners-leads-ae`, paste the id into `wrangler.jsonc`, then `npx wrangler d1 migrations apply straitspartners-leads-ae --remote` | The India database is not shared |
| 2 | Set secrets for the UAE Worker: `ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET`, `ZOHO_REFRESH_TOKEN`, `TURNSTILE_SECRET`, `IP_SALT`, `GITHUB_OAUTH_*` (can be dummy values: the CMS is not shipped) | `npx wrangler secret put <NAME>` |
| 3 | Confirm which Zoho account and data centre receive UAE leads; edit `ZOHO_*` vars in `wrangler.jsonc` if not the India account | Defaults are the India deployment's values |
| 4 | Enquiry mail: `MAIL_TO` is the .in company inbox. For delivery through the Zoho Mail API, that mailbox must exist in the Zoho Mail account behind `ZOHO_MAIL_ACCOUNT_ID`; set `MAIL_FROM` if sending from a different mailbox | Until `ZOHO_MAIL_ACCOUNT_ID` is set, leads are stored in D1 and CRM only |
| 5 | Create a Turnstile widget for straitspartners.ae; set `PUBLIC_TURNSTILE_SITE_KEY` at build time | Forms refuse submissions without it in production |
| 6 | DNS and route: add straitspartners.ae (and www redirect) as a custom domain on the `straitspartners-ae` Worker | |
| 7 | Optional: `PUBLIC_GA_ID`, `PUBLIC_GSC_VERIFICATION`, `PUBLIC_BING_VERIFICATION` at build time; submit `/sitemap.xml` in Search Console | Analytics banner appears only when a GA id is set |
| 8 | Booking page: `bookingUrl` is still `https://meet.straitspartners.co`; confirm it offers UAE-friendly slots (GST+4) | `src/lib/site.ts` |
| 9 | Social links in the footer are the India accounts; replace if the UAE has its own | `site.ts` |
| 10 | App-store and sign-up links on product pages are India partner links; swap for UAE partner links if they differ | `src/content/products/*.md` |
| 11 | Native Arabic review of `ar.ts`; UAE counsel review of the privacy policy; partner approval | Required before the "DRAFT" marking is lifted |
| 12 | Kept English insight articles are the India site's: several mention India, INR or GST in passing. Review, or delete the article and its cover image | 19 articles are kept; India-specific ones were removed before the split |

## 7. Known limits

- Detail pages (services, products, insights, privacy policy) are English only; Arabic links to them say "(بالإنجليزية)".
- Page last-modified dates come from `src/data/lastmod.json` (hand-maintained), not git.
- No pricing appears on the site. Any price added must be marked "Indicative - subject to confirmation".
- The requirement finder and its JSON are English only.
- 18 Dec 2026, on this repository: `npm run validate` passed (72 unit tests), Playwright 136 passed (4 desktop/mobile-only skips), Lighthouse budgets passed on 6 URLs. Tests that asserted India data (legacy redirect table, India H1s, GST and Tally answers, call and email links) were rewritten for the UAE site.
