// Validates content against the playbook rules BEFORE the build. Run: npm run test:content
// Exit code 1 on any problem (pass mark: 0 errors, 0 warnings).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import matter from 'gray-matter';
import { fileDate } from './build-lastmod.mjs';

const root = process.cwd();
const problems = [];
const bad = (f, m) => problems.push(`${path.relative(root, f)}: ${m}`);
const words = (s) => (s || '').trim().split(/\s+/).filter(Boolean).length;
const TODAY = new Date();

/** Copy rules (playbook sections 1 and 10, organisation rules). */
const BANNED = [
  [/\bresellers?\b/i, 'the word "reseller" is not allowed'],
  [new RegExp(['indo', 'kris' + 'na'].join('\\s?') + '|\\bIKT\\b', 'i'), 'entity isolation: never mention another group entity'],
  [/\bCPA\b/, '"CPA" must never appear'],
  [/FCA,\s*CISA|CISA,\s*CDPSE|CDPSE,\s*CFE/, 'credential line must be "CA Loganathan Anandan, FCA · CISA · CDPSE · CFE" (middle dots)'],
  [/\b(?:the )?leading\b|\btop[- ]rated\b|\bno\.? ?1\b|\bnumber one\b|\bexclusive\b|\bunparalleled\b|\bunmatched\b|\bworld[- ]class\b|\bcutting[- ]edge\b|\bgame[- ]chang(?:er|ing)\b|\brevolutioni[sz]e\b|\bbest[- ]in[- ]class\b|\bthe best\b|\bpremier\b|\bultimate\b/i, 'superlative or ranking claim'],
  [/\bonly (?:zoho )?partner\b/i, '"only partner" claim'],
  [/\b300\+|\b20\+ zoho|\b7\+ years|\b17 years|four countries|\b4 countries|hundreds of (?:clients|projects)/i, 'unconfirmed statistic'],
  [/\bAustralia\b/, 'office or market not confirmed by the owner (docs/REVIEW.md A3)'],
  [/(?:₹\s?\d|\bRs\.?\s?\d|\bINR\s?\d|\bUSD\s?\d|\$\s?\d|\bIDR\s?\d|\bRp\.?\s?\d)/i, 'price figure (quote on request)'],
  // Zoho ERP: verified live 04 Nov 2026 (launched in India 23 Jan 2026; zoho.com/blog/erp/erp-software-for-india.html). Rule lifted.
  [/<!-- wp:|\[elementor|\[vc_|\[\/?et_pb/, 'leftover WordPress shortcode'],
  [/(?:^|\s)(?:Lorem ipsum|TODO|TBD|PLACEHOLDER|XXX)(?:\s|$)/i, 'placeholder text'],
  [/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, 'emoji'],
  [/—/, 'em dash'],
];

function* walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

const sets = { products: [], services: [], articles: [] };
for (const kind of Object.keys(sets)) {
  for (const f of walk(path.join(root, 'src/content', kind))) {
    if (!f.endsWith('.md')) continue;
    try {
      const parsed = matter(fs.readFileSync(f, 'utf8'));
      sets[kind].push({ f, d: parsed.data, body: parsed.content, slug: path.basename(f, '.md') });
    } catch (e) {
      bad(f, `front matter parse error: ${e.message.split('\n')[0]}`);
    }
  }
}

// Every internal path that exists, for link checking.
const known = new Set(['/', '/about/', '/services/', '/zoho-products/', '/blogs/', '/careers/', '/careers/zoho-developer/', '/careers/accounts-assistant/', '/careers/accounts-intern/', '/contact/', '/free-n8n-workflows/', '/privacy-policy/', '/blogs/feed.xml', '/requirement-finder/', '/zoho-ai/', '/editorial-policy/', '/zoho-partner-india/', '/zoho-partner-uae/']);
for (const s of sets.services) known.add(`/services/${s.slug}/`);
for (const s of sets.products) known.add(`/zoho-products/${s.slug}/`);
for (const s of sets.articles) known.add(`/blogs/${s.slug}/`);

let hasHistory = false;
try {
  hasHistory = execFileSync('git', ['rev-parse', '--is-shallow-repository'], { encoding: 'utf8' }).trim() === 'false';
} catch {
  /* not a git checkout */
}
const seenTitles = new Map();
for (const [kind, list] of Object.entries(sets)) {
  for (const { f, d, body, slug } of list) {
    // An article's "updated" date feeds <lastmod> and BlogPosting.dateModified. It may be earlier than the file's
    // last commit (a typo fix is not a content change), but never later: that would claim an edit git has no record of.
    if (kind === 'articles' && hasHistory && d.updated) {
      const gitDate = fileDate(path.relative(root, f));
      const upd = new Date(d.updated).toISOString().slice(0, 10);
      if (gitDate && upd > gitDate) bad(f, `updated ${upd} is later than the file's last change in git (${gitDate})`);
      if (d.date && upd < new Date(d.date).toISOString().slice(0, 10)) bad(f, 'updated is earlier than date');
    }
    if (!d.title) bad(f, 'missing title');
    if (!d.seoTitle) bad(f, 'missing seoTitle');
    else {
      if (!/ \| Straits Partners$/.test(d.seoTitle)) bad(f, 'seoTitle must end with " | Straits Partners"');
      if ((d.seoTitle.match(/Straits Partners/g) ?? []).length > 1) bad(f, 'seoTitle repeats the brand name');
      if (d.seoTitle.length > 59) bad(f, `seoTitle is ${d.seoTitle.length} characters (max 59: the daily search monitor reports 60 as too long)`);
      if (seenTitles.has(d.seoTitle)) bad(f, `duplicate seoTitle with ${seenTitles.get(d.seoTitle)}`);
      seenTitles.set(d.seoTitle, slug);
    }
    const dl = (d.description || '').length;
    if (dl < 110 || dl > 165) bad(f, `description is ${dl} characters (target 120 to 160, allowed 110 to 165)`);
    const n = words(d.answer);
    if (n < 40 || n > 80) bad(f, `answer is ${n} words (must be 40 to 80)`);
    if (kind === 'products') {
      if (!d.keyFacts || d.keyFacts.length < 3 || d.keyFacts.length > 6) bad(f, 'keyFacts must have 3 to 6 items');
      if (!d.faq || d.faq.length < 4 || d.faq.length > 8) bad(f, 'product pages need 4 to 8 FAQs');
      if (!d.sources?.length) bad(f, 'product pages need at least one source (the vendor page)');
      if (!d.offer || d.offer.length < 4) bad(f, 'offer needs at least 4 items');
    }
    if (kind === 'services') {
      if (!d.faq || d.faq.length < 4 || d.faq.length > 8) bad(f, 'service pages need 4 to 8 FAQs');
      if (!d.steps || d.steps.length < 3) bad(f, 'steps needs at least 3 items');
    }
    if (kind === 'articles') {
      if (d.faq && (d.faq.length < 2 || d.faq.length > 8)) bad(f, 'articles with FAQs need 2 to 8');
      if (!fs.existsSync(path.join(root, 'public/images/blog', `${d.cover ?? slug}.webp`))) bad(f, 'cover image missing: run node scripts/build-covers.mjs (the build does this automatically)');
    }
    // Vendor claims need a source (rule 2) and a fresh review date (90-day half-life).
    const claimText = `${d.answer}\n${body}\n${JSON.stringify(d.faq ?? [])}\n${JSON.stringify(d.keyFacts ?? [])}`;
    const vendorClaim = /\bZoho (?:states|lists|describes|names|documents|notes)\b/.test(claimText);
    if (vendorClaim && !d.sources?.length) bad(f, 'makes vendor claims but lists no sources');
    // Articles are always held to the 90-day review, sourced on the page or not (Insights keep sources in seo/insights/).
    if (d.sources?.length || vendorClaim || kind === 'articles') {
      const dr = new Date(d.dateReviewed);
      if (Number.isNaN(dr.getTime())) bad(f, 'dateReviewed is required when sources are listed');
      else if ((TODAY - dr) / 86_400_000 > 90) bad(f, `dateReviewed is older than 90 days (${d.dateReviewed}); re-check the sources`);
    }
    const text = [d.title, d.seoTitle, d.description, d.answer, ...(d.keyFacts ?? []), ...(d.offer ?? []), ...(d.deliverables ?? []), ...(d.steps ?? []).map((s) => `${s.title} ${s.text}`), JSON.stringify(d.faq ?? []), body].join('\n');
    for (const [re, msg] of BANNED) {
      const m = text.match(re);
      if (m) bad(f, `${msg} (found: "${m[0]}")`);
    }
    // Internal links in markdown bodies must resolve.
    for (const m of body.matchAll(/\]\((\/[^)\s#?]*)/g)) if (!known.has(m[1])) bad(f, `broken internal link ${m[1]}`);
    if (d.product && !sets.products.some((p) => p.slug === d.product)) bad(f, `unknown product "${d.product}"`);
    if (d.signupUrl && !/^https:\/\/store\.zoho\.(com|in)\//.test(d.signupUrl)) bad(f, 'signupUrl must be a Zoho store partner link');
    for (const s of d.sources ?? []) if (!/^https:\/\//.test(s.url)) bad(f, `source URL must be https: ${s.url}`);
    if (/^# /m.test(body)) bad(f, 'body must not contain an H1 (the template renders it)');
  }
}

for (const slug of ['zoho-crm', 'zoho-books', 'zoho-inventory', 'zoho-expense', 'zoho-people', 'zoho-recruit', 'zoho-salesiq', 'zoho-one', 'zoho-creator']) {
  if (!sets.products.some((p) => p.slug === slug)) problems.push(`products: missing ${slug}`);
}
for (const slug of ['consulting-implementation', 'data-migration', 'training-support', 'zoho-development', 'web-design-marketing']) {
  if (!sets.services.some((p) => p.slug === slug)) problems.push(`services: missing ${slug}`);
}
// Every live row in the redirect map must be produced by the site; every 301 target must exist (rankings first).
const csv = fs.readFileSync(path.join(root, 'redirects/redirect-map.csv'), 'utf8').trim().split(/\r?\n/).slice(1);
for (const line of csv) {
  const [from, to, status] = line.split(',');
  if (status === '200' && !known.has(from) && from !== '/contact/thanks/') problems.push(`redirect-map.csv: live page ${from} is not produced by the site`);
  if (status === '301' && !known.has(to) && to !== '/blogs/feed.xml' && to !== '/sitemap.xml' && !to.startsWith('(')) problems.push(`redirect-map.csv: ${from} points to ${to}, which does not exist`);
}

for (const p of problems) console.log('PROBLEM ' + p);
console.log(`${sets.products.length} products, ${sets.services.length} services, ${sets.articles.length} articles checked: ${problems.length} problems`);
process.exit(problems.length ? 1 : 0);
