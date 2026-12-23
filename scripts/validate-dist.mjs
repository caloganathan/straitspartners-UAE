// Validates the BUILT site (dist/) against the playbook acceptance criteria (sections 5.4 and 11). Run: npm run test:dist
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { parse } from 'node-html-parser';

const root = process.cwd();
const dist = path.join(root, 'dist');
// UAE site: market mode is on by default (MARKET_ORIGIN, hreflang en/ar pairs, WhatsApp-only contact, no email or tel: links).
const MARKET_ORIGIN = process.env.MARKET_ORIGIN || 'https://straitspartners.ae'; // UAE site: English + Arabic, WhatsApp-only contact
const SITE = MARKET_ORIGIN || 'https://straitspartners.in';
const errors = [];
const err = (p, m) => errors.push(`${p}: ${m}`);
// SEO handover v2 (section 5): rules whose fix needs owner-approved copy are warnings; `--strict` (npm run seo:lint) fails on them.
const STRICT = process.argv.includes('--strict') || process.env.SEO_STRICT === '1';
const warnings = [];
const warn = (p, m) => (STRICT ? err(p, m) : warnings.push(`${p}: ${m}`));
const redirectTable = JSON.parse(fs.readFileSync(path.join(root, 'worker/redirects.generated.json'), 'utf8'));
/** Internal hrefs that would answer with a redirect, 410 or a robots-blocked path instead of a page (section 5.1). */
function nonFinalHref(href) {
  const p = href.split('#')[0].split('?')[0];
  if (!p) return null;
  if (redirectTable[p]) return redirectTable[p] === '#gone' ? '410 (redirect map)' : `301 to ${redirectTable[p]} (redirect map)`;
  if (/^\/(tag|category|author|team|page|wp-[a-z]+|20\d\d)\b/.test(p) || /\/feed\/?$/.test(p)) return 'legacy WordPress pattern (301 or 410)';
  if (/^\/(api|admin)(\/|$)/.test(p)) return 'path blocked by robots.txt';
  const last = p.split('/').pop() ?? '';
  if (!p.endsWith('/') && !last.includes('.')) return `301 to ${p}/ (missing trailing slash)`;
  return null;
}
const titles = new Map();
const descs = new Map();
const typesOf = (n) => [].concat(n['@type'] ?? []);

function* walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}
const rel = (f) => path.relative(dist, f).split(path.sep).join('/');
const urlOf = (f) => {
  const r = rel(f);
  if (r === 'index.html') return '/';
  if (r === '404.html') return '/404/';
  if (r.endsWith('/index.html')) return '/' + r.slice(0, -'index.html'.length);
  return null;
};

const pages = new Map();
for (const f of walk(dist)) {
  if (!f.endsWith('.html') || rel(f).startsWith('admin/')) continue; // the CMS page is not part of the public site
  const u = urlOf(f);
  if (u) pages.set(u, { file: f, doc: parse(fs.readFileSync(f, 'utf8')) });
}
const exists = (p) => {
  const clean = p.split('#')[0].split('?')[0];
  if (pages.has(clean)) return true;
  const f = path.join(dist, clean);
  return fs.existsSync(f) && fs.statSync(f).isFile();
};

// 1. every live row in the redirect map is in the build
for (const l of fs.readFileSync(path.join(root, 'redirects/redirect-map.csv'), 'utf8').trim().split(/\r?\n/).slice(1)) {
  const [src, , status] = l.split(',');
  if (status === '200' && src.endsWith('/') && !pages.has(src)) err('redirect-map.csv', `live URL ${src} is not in the build`);
}

// 1b. every path the cross-domain hreflang cluster claims for this site is actually built (src/lib/hreflang.ts)
{
  const src = fs.readFileSync(path.join(root, 'src/lib/hreflang.ts'), 'utf8');
  const block = src.slice(src.indexOf('export const SHARED_PATHS'), src.indexOf('];', src.indexOf('export const SHARED_PATHS')));
  for (const [, p] of block.matchAll(/'([^']+)'/g)) if (!pages.has(p)) err('src/lib/hreflang.ts', `SHARED_PATHS lists ${p}, which this site does not build`);
}

// 2. per-page checks
const indexable = new Set();
const gz = (p) => zlib.gzipSync(fs.readFileSync(path.join(dist, p))).length;
for (const [u, { file, doc }] of pages) {
  const name = rel(file);
  const noindex = /noindex/.test(doc.querySelector('meta[name="robots"]')?.getAttribute('content') ?? '');
  if (!noindex) indexable.add(u);
  const wantLang = MARKET_ORIGIN && u.startsWith('/ar/') ? 'ar' : 'en';
  if (doc.querySelector('html')?.getAttribute('lang') !== wantLang) err(name, `html lang must be "${wantLang}"`);
  if (wantLang === 'ar' && doc.querySelector('html')?.getAttribute('dir') !== 'rtl') err(name, 'Arabic page must have dir="rtl"');
  const h1 = doc.querySelectorAll('h1');
  if (h1.length !== 1) err(name, `has ${h1.length} <h1> (must be exactly 1)`);
  const title = doc.querySelector('title')?.text.trim();
  if (!title) err(name, 'missing <title>');
  // Indexable pages: 60 characters at most, so Google shows the whole title (SEO handoff v2, task 8).
  else if (title.length > (noindex ? 75 : 60)) err(name, `title is ${title.length} characters (max ${noindex ? 75 : 60})`);
  const desc = doc.querySelector('meta[name="description"]')?.getAttribute('content');
  if (!desc || desc.length < 50) err(name, 'missing or short meta description');
  if (!noindex) {
    // Section 5.2: unique titles and descriptions; titles 50-60 and descriptions 140-160 characters.
    if (title) {
      if (titles.has(title)) err(name, `duplicate <title> (also on ${titles.get(title)})`);
      titles.set(title, u);
      if (title.length < 50) warn(name, `title is ${title.length} characters (target 50-60; proposal in seo/meta-proposals.csv)`);
    }
    if (desc) {
      if (descs.has(desc)) err(name, `duplicate meta description (also on ${descs.get(desc)})`);
      descs.set(desc, u);
      if (desc.length < 140 || desc.length > 160) warn(name, `meta description is ${desc.length} characters (target 140-160; proposal in seo/meta-proposals.csv)`);
    }
    // Section 5.2: Open Graph and Twitter card tags with a 1200x630 image.
    for (const [sel, label] of [
      ['meta[property="og:title"]', 'og:title'],
      ['meta[property="og:description"]', 'og:description'],
      ['meta[property="og:type"]', 'og:type'],
      ['meta[name="twitter:card"]', 'twitter:card'],
      ['meta[name="twitter:title"]', 'twitter:title'],
      ['meta[name="twitter:description"]', 'twitter:description'],
      ['meta[name="twitter:image"]', 'twitter:image'],
    ])
      if (!doc.querySelector(sel)?.getAttribute('content')) err(name, `missing ${label}`);
    if (doc.querySelector('meta[property="og:url"]')?.getAttribute('content') !== SITE + u) err(name, 'og:url does not equal the canonical URL');
    if (doc.querySelector('meta[property="og:image:width"]')?.getAttribute('content') !== '1200' || doc.querySelector('meta[property="og:image:height"]')?.getAttribute('content') !== '630') err(name, 'og:image is not declared as 1200x630');
    // AEO-07: every page advertises the RSS feed.
    if (!doc.querySelector('link[rel="alternate"][type="application/rss+xml"]')) err(name, 'missing <link rel="alternate"> to the RSS feed');
    // AEO-01: main content is in the server-rendered HTML (AI crawlers do not run JavaScript).
    const mainWords = (doc.querySelector('main')?.text ?? '').trim().split(/\s+/).filter(Boolean).length;
    if (mainWords < 80) err(name, `<main> has ${mainWords} words in the server-rendered HTML (minimum 80): content may be client-only`);
  }
  const canon = doc.querySelector('link[rel="canonical"]')?.getAttribute('href');
  // noindex pages (404, thank-you) carry no canonical: a canonical to a URL that is not a real page misleads crawlers
  if (noindex) {
    if (canon) err(name, `noindex page should not declare a canonical (found ${canon})`);
  } else if (canon !== SITE + u) err(name, `canonical is ${canon}, expected ${SITE + u}`);
  const alts = doc.querySelectorAll('link[rel="alternate"][hreflang]');
  if (!MARKET_ORIGIN && alts.length) err(name, 'hreflang is not used on this single-language site');
  if (MARKET_ORIGIN && !noindex && alts.length) {
    // hreflang set: includes this page, x-default, and every alternate points to a built page that links back
    const set = new Map(alts.map((a) => [a.getAttribute('hreflang'), a.getAttribute('href')]));
    if (!set.has('x-default')) err(name, 'hreflang set has no x-default');
    if (![...set.values()].includes(SITE + u)) err(name, 'hreflang set does not include the page itself');
    for (const [lang, href] of set) {
      // Cross-domain alternates (straitspartners.in) are built by the sister repo, which runs the same reciprocity rule.
      if (!href.startsWith(SITE + '/')) continue;
      const target = pages.get(href.replace(SITE, ''));
      if (!target) { err(name, `hreflang ${lang} points to ${href}, which is not built`); continue; }
      const back = target.doc.querySelectorAll('link[rel="alternate"][hreflang]').map((a) => a.getAttribute('href'));
      if (!back.includes(SITE + u)) err(name, `hreflang ${lang} target ${href} does not link back`);
    }
  }
  const og = doc.querySelector('meta[property="og:image"]')?.getAttribute('content');
  if (!og || !exists(og.replace(SITE, ''))) err(name, `og:image missing from the build: ${og}`);
  // structured data
  const ld = doc.querySelectorAll('script[type="application/ld+json"]');
  if (!noindex && ld.length === 0) err(name, 'no JSON-LD');
  for (const s of ld) {
    let data;
    try {
      data = JSON.parse(s.text);
    } catch (e) {
      err(name, `invalid JSON-LD: ${e.message}`);
      continue;
    }
    const nodes = data['@graph'] ?? [data];
    if (!nodes.some((n) => [].concat(n['@type']).includes('Organization'))) err(name, 'JSON-LD graph has no Organization');
    for (const n of nodes) {
      if (n['@type'] === 'FAQPage') {
        const visible = doc.text.replace(/\s+/g, ' ');
        for (const q of n.mainEntity) if (!visible.includes(q.name.replace(/\s+/g, ' ').slice(0, 40))) err(name, `FAQPage question not visible on the page: ${q.name.slice(0, 50)}`);
      }
    }
  }
  // Section 5.3: required types per template, stable @ids, dates bound to visible text (AEO-03).
  if (!noindex) {
    const nodes = ld.flatMap((s) => {
      try {
        const d = JSON.parse(s.text);
        return d['@graph'] ?? [d];
      } catch {
        return [];
      }
    });
    const find = (t) => nodes.filter((n) => typesOf(n).includes(t));
    const org = find('Organization')[0];
    if (org) for (const k of ['@id', 'logo', 'sameAs', 'contactPoint']) if (!org[k]) err(name, `Organization has no ${k}`);
    if (!find('WebSite').length) err(name, 'JSON-LD has no WebSite');
    const page = nodes.find((n) => typesOf(n).some((t) => ['WebPage', 'AboutPage', 'CollectionPage', 'ContactPage'].includes(t)));
    if (!page) err(name, 'JSON-LD has no WebPage');
    else if (!page.dateModified) err(name, `${typesOf(page)[0]} has no dateModified`);
    if (u !== '/' && !find('BreadcrumbList').length) err(name, 'JSON-LD has no BreadcrumbList');
    for (const t of ['Review', 'AggregateRating', 'Offer']) if (find(t).length || JSON.stringify(nodes).includes(`"${t}"`)) err(name, `JSON-LD contains ${t} (not published on the page)`);
    const ldText = JSON.stringify(nodes);
    if (/CISA|CDPSE/.test(ldText) && !ldText.includes('FCA · CISA · CDPSE · CFE')) err(name, 'credential line in JSON-LD is not exactly "FCA · CISA · CDPSE · CFE"');
    if (u === '/' && !org) err(name, 'home JSON-LD has no Organization');
    // The UAE address is correspondence only: the Organization must not claim premises (no LocalBusiness type, no PostalAddress).
    if (org && (typesOf(org).some((t) => /ProfessionalService|LocalBusiness/.test(t)) || org.address)) err(name, 'Organization JSON-LD claims a place of business (correspondence address only)');
    if (u === '/about/' && !find('AboutPage').length) err(name, 'About page JSON-LD has no AboutPage');
    if (['/blogs/', '/services/', '/zoho-products/'].includes(u)) {
      if (!find('CollectionPage').length) err(name, 'hub JSON-LD has no CollectionPage');
      if (!find('ItemList').length) err(name, 'hub JSON-LD has no ItemList');
    }
    if (/^\/(services|zoho-products)\/[^/]+\/$/.test(u)) {
      const svc = find('Service')[0];
      if (!svc) err(name, 'service page JSON-LD has no Service');
      else if (svc.provider?.['@id'] !== org?.['@id'] || !svc.areaServed) err(name, 'Service needs provider -> Organization @id and areaServed');
    }
    if (/^\/blogs\/[^/]+\/$/.test(u)) {
      const art = find('BlogPosting')[0] ?? find('Article')[0];
      if (!art) err(name, 'article JSON-LD has no BlogPosting');
      else for (const k of ['headline', 'datePublished', 'dateModified', 'author', 'publisher', 'inLanguage', 'mainEntityOfPage']) if (!art[k]) err(name, `BlogPosting has no ${k}`);
    }
    // AEO-03: the visible "Last reviewed" date and the JSON-LD lastReviewed are the same value.
    const shown = doc.querySelector('[data-last-reviewed] time')?.getAttribute('datetime');
    if (/^\/(services|zoho-products|blogs)\/[^/]+\/$/.test(u) && !shown) err(name, 'no visible "Last reviewed" line (AEO-03)');
    if (shown && page?.lastReviewed !== shown) err(name, `visible Last reviewed ${shown} differs from JSON-LD lastReviewed ${page?.lastReviewed}`);
    // AEO-06: stable ids on section headings (deep links). Warning: wording changes need owner approval.
    const noId = doc.querySelectorAll('main h2, main h3').filter((h) => !h.getAttribute('id') && !h.closest('a, ol, aside, .card, .facts, .cta-band, [aria-hidden="true"]'));
    if (noId.length) warn(name, `${noId.length} content h2/h3 heading(s) without an id: ${noId.map((h) => `"${h.text.trim().slice(0, 30)}"`).join(', ')}`);
    // Section 5.2: the first image in <main> is likely the LCP image and must not be lazy-loaded.
    const firstImg = doc.querySelector('main img');
    if (firstImg && firstImg.getAttribute('loading') === 'lazy' && doc.querySelector('main .page-head, main .hero-ai')?.querySelector('img') === firstImg) warn(name, `above-the-fold image is lazy-loaded: ${firstImg.getAttribute('src')}`);
  }
  // images
  for (const img of doc.querySelectorAll('img')) {
    const src = img.getAttribute('src') ?? '';
    if (!img.hasAttribute('alt')) err(name, `image without alt attribute: ${src}`);
    if (!img.getAttribute('width') || !img.getAttribute('height')) err(name, `image without width and height: ${src}`);
    if (src.startsWith('/') && !exists(src)) err(name, `image file missing: ${src}`);
  }
  // internal links and external link safety
  for (const a of doc.querySelectorAll('a[href]')) {
    const href = a.getAttribute('href');
    if (href.startsWith('/') && !href.startsWith('//') && !exists(href)) err(name, `broken internal link: ${href}`);
    const abs = href.startsWith(SITE) ? href.slice(SITE.length) || '/' : href;
    if (abs.startsWith('/') && !abs.startsWith('//')) {
      const why = nonFinalHref(abs);
      if (why) err(name, `internal link to a non-final URL ${href}: ${why} (section 5.1)`);
    }
    if (/^https?:/.test(href) && a.getAttribute('target') === '_blank' && !/noopener/.test(a.getAttribute('rel') ?? '')) err(name, `target=_blank without rel=noopener: ${href}`);
    if (/store\.zoho\.(com|in)\//.test(href) && !/sponsored/.test(a.getAttribute('rel') ?? '')) err(name, `partner link without rel=sponsored: ${href}`);
    if (/^https?:\/\/(localhost|127\.)/.test(href)) err(name, `link to local address: ${href}`);
  }
  // headings do not skip levels inside the main content
  const levels = doc.querySelectorAll('main h1, main h2, main h3, main h4').map((h) => Number(h.tagName[1]));
  for (let i = 1; i < levels.length; i++) if (levels[i] - levels[i - 1] > 1) err(name, `heading level jumps from h${levels[i - 1]} to h${levels[i]}`);
  // ids unique
  const ids = doc.querySelectorAll('[id]').map((e) => e.getAttribute('id'));
  const dup = ids.find((x, i) => ids.indexOf(x) !== i);
  if (dup) err(name, `duplicate id "${dup}"`);
  // third-party scripts only from the allowed list
  for (const s of doc.querySelectorAll('script[src]')) {
    const src = s.getAttribute('src');
    if (/^https?:/.test(src)) err(name, `external script on page load: ${src}`);
  }
}

// The founder is named once in visible text, in the About page's Leadership section only.
// JSON-LD may also name him (Person on About, BlogPosting author on articles). That is not visible text.
const stripLd = (html) => html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '');
for (const needle of ['Loganathan Anandan', 'FCA · CISA · CDPSE · CFE']) {
  const hits = [];
  for (const [u, { file }] of pages) {
    const raw = fs.readFileSync(file, 'utf8');
    const count = stripLd(raw).split(needle).length - 1;
    if (count) hits.push({ u, count });
  }
  const llmsPath = path.join(dist, 'llms.txt');
  if (fs.existsSync(llmsPath)) {
    const count = fs.readFileSync(llmsPath, 'utf8').split(needle).length - 1;
    if (count) hits.push({ u: '/llms.txt', count });
  }
  const total = hits.reduce((sum, hit) => sum + hit.count, 0);
  // Market variant: the Arabic about page is a translation of /about/ and carries the same line once.
  const allowed = MARKET_ORIGIN ? ['/about/', '/ar/about/'] : ['/about/'];
  if (total !== hits.length || hits.length !== allowed.length || !hits.every((h) => allowed.includes(h.u))) {
    err('founder references', `"${needle}" must appear exactly once and only on /about/ (found ${JSON.stringify(hits)})`);
  }
}

// 3. JavaScript budget: gzip size of everything under /_astro
let js = 0;
for (const f of walk(path.join(dist, '_astro'))) if (f.endsWith('.js')) js += gz(rel(f));
if (js > 12_000) err('_astro', `JavaScript totals ${js} bytes gzip (budget 12000)`);

// 4. sitemap lists exactly the indexable pages
const sm = fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8');
const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(SITE, ''));
for (const l of locs) if (!pages.has(l)) err('sitemap.xml', `lists ${l}, which is not built`);
for (const u of indexable) if (!locs.includes(u) && !u.startsWith('/404')) err('sitemap.xml', `is missing indexable page ${u}`);
for (const l of locs) if (!indexable.has(l)) err('sitemap.xml', `lists non-indexable page ${l}`);

// 5. robots.txt does not block parameter URLs, and points to the sitemap
const robots = fs.readFileSync(path.join(dist, 'robots.txt'), 'utf8');
if (/Disallow:.*\?/.test(robots)) err('robots.txt', 'must not block parameter URLs: Google has to crawl them to see the 301');
if (!robots.includes(`${SITE}/sitemap.xml`)) err('robots.txt', 'missing Sitemap line');

// 6. AEO-02: llms.txt and the sitemap come from the same collections and must not drift.
const llms = fs.readFileSync(path.join(dist, 'llms.txt'), 'utf8');
const llmsUrls = [...llms.matchAll(/\]\((https:\/\/[^)]+)\)/g)].map((m) => m[1].replace(SITE, ''));
for (const l of llmsUrls) if (!locs.includes(l)) err('llms.txt', `lists ${l}, which is not in the sitemap`);
for (const l of locs) if (/^\/(services|zoho-products|blogs)\/[^/]+\/$/.test(l) && !llmsUrls.includes(l)) err('llms.txt', `is missing ${l} (in the sitemap)`);

// 7. AEO-09: one entity: name, email and phone identical in Organization schema, footer, contact page and llms.txt.
const homeLd = JSON.parse(pages.get('/').doc.querySelector('script[type="application/ld+json"]').text)['@graph'];
const orgNode = homeLd.find((n) => typesOf(n).includes('Organization'));
// Market variant: no public email and no phone to dial (owner instruction, 15 Dec 2026). The entity is name + WhatsApp number instead.
const telDigits = String(MARKET_ORIGIN ? (process.env.MARKET_WHATSAPP_DIGITS ?? '971521506786') : orgNode.telephone).replace(/\D/g, '');
const checkEntity = (where, text, hrefs) => {
  if (!text.includes(orgNode.name)) err('entity (AEO-09)', `${where} does not state the name "${orgNode.name}"`);
  if (MARKET_ORIGIN) {
    if (orgNode.email) err('entity (AEO-09)', `Organization schema must not carry an email in this market (found ${orgNode.email})`);
    if (telDigits && !text.replace(/\D/g, '').includes(telDigits.slice(-9))) err('entity (AEO-09)', `${where} does not show the WhatsApp number`);
    return;
  }
  if (!text.includes(orgNode.email) && !hrefs.includes(`mailto:${orgNode.email}`)) err('entity (AEO-09)', `${where} does not show the email ${orgNode.email}`);
  if (!text.replace(/\D/g, '').includes(telDigits.slice(-10)) && !hrefs.includes(`tel:${orgNode.telephone}`)) err('entity (AEO-09)', `${where} does not show the phone ${orgNode.telephone}`);
};
for (const [where, u] of [['footer (home)', '/'], ['contact page', '/contact/']]) {
  const d = pages.get(u)?.doc;
  if (!d) continue;
  const scope = where.startsWith('footer') ? d.querySelector('footer') : d;
  checkEntity(where, scope.text, scope.querySelectorAll('a[href]').map((a) => a.getAttribute('href')));
}
checkEntity('llms.txt', llms, []);

// 8. Market variants: no email address, mailto or tel link anywhere in the built site, and no leakage of another market's origin.
if (MARKET_ORIGIN) {
  const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.(?!(?:png|jpe?g|webp|svg|gif|woff2?|avif)\b)[A-Za-z]{2,}/;
  for (const f of walk(dist)) {
    if (!/\.(html|txt|xml|json|webmanifest|js|css)$/.test(f)) continue;
    const text = fs.readFileSync(f, 'utf8');
    const m = text.match(EMAIL);
    if (m) err(rel(f), `contains an email address (${m[0]}): enquiries must go through the form only`);
    if (/\.(html|txt|xml|json|webmanifest)$/.test(f)) {
      if (/mailto:/i.test(text)) err(rel(f), 'contains a mailto: link');
      if (/href="tel:/i.test(text)) err(rel(f), 'contains a tel: link (WhatsApp only)');
    }
    // hreflang alternates to the sister site are metadata, not leakage (src/lib/hreflang.ts): strip them before the check.
    const noHreflang = text.replace(/<(?:xhtml:)?link rel="alternate" hreflang="[^"]+" href="https:\/\/straitspartners\.in\/[^"]*"\s*\/?>/g, '');
    if (/straitspartners\.in\b/.test(noHreflang)) err(rel(f), 'refers to straitspartners.in');
  }
}

for (const w of warnings) console.log('WARN ' + w);
for (const e of errors) console.log('ERROR ' + e);
console.log(`${pages.size} pages checked, JS ${js} bytes gzip, ${errors.length} errors, ${warnings.length} warnings${STRICT ? ' (strict)' : ' (run with --strict to fail on warnings)'}`);
process.exit(errors.length ? 1 : 0);
