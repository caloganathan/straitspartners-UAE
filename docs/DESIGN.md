# Design rules as built

All styles are in `src/styles/global.css`. Plain semantic CSS with custom properties; no utility framework.

## Colour (60 / 30 / 10)

Tokens come from the Straits "sp" mark (red, blue, orange, green).

| Role | Token | Value | Use |
| --- | --- | --- | --- |
| Canvas (60%) | `--white`, `--canvas` | `#ffffff`, `#f5f7fa` | Page and alternate sections |
| Authority (30%) | `--navy`, `--navy-2` | `#0b2447`, `#13315c` | Hero, footer, dark sections, headings |
| Action (10%) | `--action`, `--action-h` | `#c8161d`, `#a81218` | Primary buttons only |
| Links | `--link` | `#0f4c8a` | Text links, always underlined |
| Accent | `--blue`, `--orange`, `--green` | `#1d6db7`, `#fba841`, `#0a7a3b` | Focus rings, kickers on dark, ticks, map dots |
| Error | `--error` | `#b42318` | Form errors, always with text |

Contrast was computed with the WCAG formula, not guessed:

| Pair | Ratio |
| --- | --- |
| Body `#12213a` on white | 16.1 |
| Muted `#4a5b73` on white / canvas | 6.9 / 6.5 |
| White on action red `#c8161d` | 5.9 (hover 7.6) |
| Link `#0f4c8a` on white / canvas | 8.7 / 8.1 |
| `#c9d6e8` on navy | 10.5 |
| Orange `#fba841` on navy | 7.9 |
| Error `#b42318` on white | 6.6 |

## Type

One display face (Plus Jakarta Sans, 200 to 800) and one text face (Inter), both self-hosted as Latin subsets in `public/fonts/`, with metric-matched fallbacks (`size-adjust`, `ascent-override`) so nothing shifts when they load. Both are licensed under the SIL Open Font License.

## Layout

* 16 px gutters on phones, 28 px from 768 px. Maximum width 1200 px.
* Grids use explicit columns: 1, then 2 from 640 px, then 3 from 1024 px. Lists of five add a call-to-action card so the last row is never a single card.
* Cards are whole-link targets with a visible hover and focus state.

## The first view

CSS only: layered gradients, a receding grid made with a perspective transform, a vignette, and an SVG system map whose connector lines move slowly.

| Rule | How |
| --- | --- |
| H1 is the largest contentful paint | Only blur and position animate; its opacity stays 1 (tested) |
| Other hero elements | Rise in with a short delay (`.rise`), opacity allowed |
| Motion budget | Transform, opacity and stroke offset only; every loop sits inside `prefers-reduced-motion: no-preference` (tested) |
| Mobile | The system map is hidden; the hero ends at about one screen |

## Components

Header with two dropdowns (button, `aria-expanded`, Escape closes, focus returns) and a mobile menu; page head with breadcrumbs, H1 and the answer; summary box; steps; FAQ (native `details`); sources with review date; call-to-action band; enquiry form with honeypot, consent checkbox and a lazily loaded Turnstile widget.

## Social and cover images

Generated at build time from page titles with the same palette (`src/lib/og.ts`, `scripts/build-covers.mjs`). Titles pass through `plain()` so Markdown markers never reach an image.

## Visual QA routine

Check at 1440, 1024, 768 and 375 px: scroll the home page and one page of each template; measure, do not eyeball (text widths, header overflow, horizontal scroll); open the dropdowns, mobile menu and every form; view social images. The Playwright suite covers horizontal scroll on every core page.

## Zoho + AI theme (v3.1 to v3.3, 14 Oct 2026)

Styles in `src/styles/ai.css`. Two colours are reserved for AI visuals: cyan `#7fdbff` (9.9:1 on navy) and violet `#a78bfa` (5.7:1).

| Element | How it is built |
| --- | --- |
| Hero background | Three drifting aurora gradients, a two-layer star field, a receding grid floor, a light-beam sweep and a vignette. CSS only; transform and opacity only |
| AI core | Two layers (`AiCore.astro`, `orbit.css`): an SVG with the glowing core, a scanning arc, two orbit tracks with comet arcs travelling round them and light pulses along the spokes; and an HTML layer with ten official Zoho product icons (CRM, Books, Inventory, People on the inner orbit; Creator, SalesIQ, Zoho One, Expense, Analytics, Recruit on the outer) in 64 px glass discs, each with a spinning colour halo, a breathing glow (opacity only) and a staggered pop-in. Both layers turn together and each icon counter-rotates about its own centre so it stays upright. Tested: no two icons overlap at 1440 and 1024 px |
| Wordmark | "Straits Partners" in the header is larger and the logo colours flow through the letters every 7 seconds (`brand-motion.css`); every colour stop is at least 3.8:1 on white; still under reduced motion and plain text in forced-colours mode |
| AI console | An "AI assistant, illustration" panel whose lines appear in sequence |
| Credentials | All three badges in the first screen (tested at 1440 x 900), heights capped below the logo |
| App marquee | Official Zoho app icons scrolling slowly; pauses on hover and focus |
| Scroll reveal | `animation-timeline: view()` where supported; content stays visible without it |
| Reduced motion | Every loop and reveal sits inside `prefers-reduced-motion: no-preference` (tested) |

Lighthouse after the change: 100/100/100/100 on home, finder, Zoho + AI, a product page, an article and contact (CLS 0, TBT 0).

## Footer and WhatsApp (v3.3)

Footer links have no underline until hover or keyboard focus. WhatsApp appears as an icon only in the footer (next to the phone number and in the social row) and as the floating button; each has an accessible name ("WhatsApp +91 875 434 9646"). The hero and call-to-action band keep a labelled "WhatsApp" button, because a call to action needs words.


## Tokens (v3.5, 16 Oct 2026)

All in `:root` in `src/styles/global.css`. New and edited components use these; older rules are migrated when touched.

| Group | Tokens |
| --- | --- |
| Colour | `--navy`, `--navy-2`, `--link`, `--blue`, `--action` (primary buttons only), `--orange`, `--green`, `--canvas`, `--white`, `--ink`, `--muted`, `--line`, `--on-dark`; AI accents `--ai-cyan`, `--ai-violet`, `--night` (ai.css) |
| Type | `--font-text`, `--font-display`; scale `--text-xs` to `--text-3xl` (H1 uses `--text-3xl`) |
| Spacing | `--space-1` (0.25rem) to `--space-8` (4rem) |
| Radius | `--radius-sm` 8px, `--radius` 14px, `--radius-lg` 16px, `--radius-pill` |
| Motion | `--dur-fast` 150ms, `--dur` 300ms, `--dur-slow` 600ms, `--ease-out`; every loop sits inside `prefers-reduced-motion: no-preference` |

## Calls to action (v3.5)

One primary action on every page: **Book a Consultation** (`SITE.bookingUrl`), red `btn-primary`. Secondary actions (requirement finder, enquiry form, WhatsApp) use ghost or outline styles. Phones get a sticky bar (Book, Call, Email). Every CTA carries `data-cta` for analytics.


## Light hero with the market map (v3.6, 16 Oct 2026)

Owner brief: a light hero with a digital map of the markets served and the five offices; cinematic motion without video. Styles in `src/styles/hero-map.css`, component `src/components/HeroMap.astro`, data `src/data/hero-map.json` built by `scripts/build-map.mjs` (part of `npm run build`) from Natural Earth 1:110m countries (public domain).

| Element | How it is built |
| --- | --- |
| Map | Dot matrix of land (one SVG path per layer, round-capped zero-length segments), markets in blue, faint 10-degree graticule. Singapore is a marker (too small for the 1:110m data) |
| Offices | Red points with a white ring, two staggered pings and a breathing glow; labels only east of the Bay of Bengal so nothing sits behind the headline; the legend names every office and market |
| Routes | Quadratic arcs between offices and markets; a gradient light runs along each (stroke offset) in turn |
| Camera | The map slowly dollies (scale and translate, 38 s alternate); a light sweep and two hazes drift for depth |
| Readability | A left-to-right scrim behind the copy (top-to-bottom on phones); navy on the hero background is 15:1, muted 8.6:1 |
| Orbit | Kept on the right, restyled for light; the illustrative AI console is hidden in this hero |
| Delivery-team panel | Replaces the founder line under the hero actions: Technical, Financial and Functional consultants, all in-house |
| Reduced motion | Every loop sits inside `prefers-reduced-motion: no-preference`; `document.getAnimations()` is 0 under reduce (tested) |

## Header (21 Dec 2026)

Why: header rules had grown across four stylesheets and contradicted each other. At laptop widths the language switch, WhatsApp pill and menu overlapped, and between 1024 and 1279 px the Book button ran off the screen. One file now owns the header: `src/styles/header.css`. Do not add header rules anywhere else.

| Rule | Requirement |
| --- | --- |
| Structure | `brand` \| `nav` (desktop only) \| `header-actions` (pill, phone, Book, menu). The actions group never shrinks and never overlaps the nav |
| Below 1280 px | Hamburger menu. The pill (العربية / English language switch) stays in the bar next to it. No desktop menu below 1280 px: six menu items plus actions do not fit |
| 1280 px and up | Full menu. Phone is an icon button (44 px). Header container widens to 1360 px |
| 1600 px and up | Phone shows its number. Header container widens to 1440 px |
| Touch targets | Every control in the header is at least 44 px high on desktop and 40 px on phones |
| Pills | White, 1 px `#c3cfe0` border, navy text, 700 weight; hover is `#eef4fb` with the blue border. Contrast of navy on white is above 14:1 |
| Gate | `npm run test:header` opens real pages at 20 widths from 360 to 2560 px and fails on any overlap, any control off-screen or any sideways scroll. Run it after `npm run build` and before any header or nav change (set `CHROMIUM_PATH` if Playwright's own browser is not installed) |

The Arabic header (`HeaderAr.astro`) uses the same structure and the same stylesheet; RTL only mirrors the push-to-the-end margin (last block of `header.css`).
