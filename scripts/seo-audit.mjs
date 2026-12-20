// Writes the owner-facing audit CSVs from the BUILT site (dist/) and the content front matter (SEO handover v2).
//   npm run build && npm run seo:audit
//   seo/content-audit.csv      SP-07 / SP-08: every blog post, word count, dates, internal links in (GSC clicks left blank)
//   seo/aeo-content-audit.csv  section 6.2: every article, service and product page, answer block, sources, links, gaps
// Report only: nothing here changes the site.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { parse } from 'node-html-parser';

const root = process.cwd();
const dist = path.join(root, 'dist');
const SITE = 'https://straitspartners.ae';
const SP08 = '/blogs/one-business-one-platform-experience-the-power-of-zoho/';

const sitemap = fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8');
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(SITE, ''));
const docs = new Map(locs.map((u) => [u, parse(fs.readFileSync(path.join(dist, u, 'index.html'), 'utf8'))]));

const words = (t) => t.trim().split(/\s+/).filter(Boolean).length;
const csvCell = (v) => {
  const s = v === undefined || v === null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const writeCsv = (file, rows) => fs.writeFileSync(path.join(root, file), rows.map((r) => r.map(csvCell).join(',')).join('\n') + '\n');
const day = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : d ? String(d).slice(0, 10) : '');
const gitDate = (f) => {
  try {
    return execFileSync('git', ['log', '-1', '--format=%cs', '--', f], { cwd: root, encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
};

/** Internal links: which pages link to which, counting content links in <main> only (not header, footer or the mobile bar). */
const linksIn = new Map(locs.map((u) => [u, new Set()]));
const linksOut = new Map();
for (const [u, doc] of docs) {
  const out = new Set();
  for (const a of doc.querySelectorAll('main a[href]')) {
    let h = a.getAttribute('href');
    if (h.startsWith(SITE)) h = h.slice(SITE.length);
    if (!h.startsWith('/') || h.startsWith('//')) continue;
    h = h.split('#')[0].split('?')[0];
    if (h === u || !linksIn.has(h)) continue;
    out.add(h);
    linksIn.get(h).add(u);
  }
  linksOut.set(u, out);
}

const collection = (dir) =>
  fs
    .readdirSync(path.join(root, 'src/content', dir))
    .filter((f) => f.endsWith('.md'))
    .map((f) => ({ id: f.replace(/\.md$/, ''), file: `src/content/${dir}/${f}`, ...matter(fs.readFileSync(path.join(root, 'src/content', dir, f), 'utf8')) }));

// ---------- SP-07 / SP-08: content audit ----------
const articles = collection('articles');
const contentRows = articles.map((a) => {
  const u = `/blogs/${a.id}/`;
  const doc = docs.get(u);
  const body = doc?.querySelector('article .prose');
  const inn = [...(linksIn.get(u) ?? [])].sort();
  return {
    u,
    row: [
      u === SP08 ? 'SP-08' : 'SP-07',
      `${SITE}${u}`,
      doc?.querySelector('title')?.text ?? '',
      doc?.querySelector('h1')?.text.trim() ?? '',
      body ? words(body.text) : '',
      words(doc?.querySelector('main')?.text ?? ''),
      day(a.data.date),
      day(a.data.updated),
      gitDate(a.file),
      day(a.data.dateReviewed),
      '',
      inn.length,
      u === SP08 ? inn.join(' ') : '',
      u === SP08 ? 'GSC flagged falling impressions (handover v2 SP-08). Owner to add GSC clicks and the impressions trend.' : '',
    ],
  };
});
contentRows.sort((a, b) => (a.u === SP08 ? -1 : b.u === SP08 ? 1 : a.u.localeCompare(b.u)));
writeCsv('seo/content-audit.csv', [
  ['task', 'url', 'title_tag', 'h1', 'word_count_body', 'word_count_main (whole page body)', 'date_published', 'date_updated_front_matter', 'git_last_modified', 'date_reviewed', 'gsc_clicks_last_28d (owner)', 'internal_links_in', 'internal_links_in_pages', 'notes'],
  ...contentRows.map((r) => r.row),
]);

// ---------- Section 6.2: AEO content audit ----------
const pagesFor = [
  ...articles.map((a) => ({ type: 'article', u: `/blogs/${a.id}/`, e: a })),
  ...collection('services').map((s) => ({ type: 'service', u: `/services/${s.id}/`, e: s })),
  ...collection('products').map((p) => ({ type: 'product', u: `/zoho-products/${p.id}/`, e: p })),
];
const aeo = pagesFor.map(({ type, u, e }) => {
  const doc = docs.get(u);
  const answer = e.data.answer ?? '';
  const aw = words(answer);
  const keyFacts = e.data.keyFacts ?? [];
  const sources = e.data.sources ?? [];
  const mainText = doc?.querySelector('main')?.text ?? '';
  const shown = doc?.querySelector('[data-last-reviewed] time')?.getAttribute('datetime') ?? '';
  const gaps = [];
  gaps.push('target question not set (owner)');
  if (!answer) gaps.push('no answer block');
  else if (aw < 40 || aw > 60) gaps.push(`answer is ${aw} words (target 40-60)`);
  if (!keyFacts.length) gaps.push(type === 'product' ? 'key facts shown in the Summary aside, not under the answer' : 'no Key facts list (owner to supply from existing copy)');
  if (!sources.length) gaps.push('no primary-source citations');
  gaps.push('no named reviewer (owner decision A4: organisational byline)');
  return [
    `${SITE}${u}`,
    type,
    doc?.querySelector('h1')?.text.trim() ?? '',
    '',
    answer ? 'yes' : 'no',
    aw,
    keyFacts.length ? `yes (${keyFacts.length})` : 'no',
    words(mainText),
    shown,
    sources.length,
    linksIn.get(u)?.size ?? 0,
    linksOut.get(u)?.size ?? 0,
    (e.data.faq ?? []).length,
    gaps.join('; '),
  ];
});
writeCsv('seo/aeo-content-audit.csv', [
  ['url', 'type', 'h1', 'target_question (owner)', 'answer_block', 'answer_words', 'key_facts', 'word_count_main', 'last_reviewed_visible', 'primary_source_citations', 'internal_links_in', 'internal_links_out', 'faq_items', 'gaps'],
  ...aeo,
]);
console.log(`seo audit: ${contentRows.length} posts in seo/content-audit.csv, ${aeo.length} pages in seo/aeo-content-audit.csv`);
