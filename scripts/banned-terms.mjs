// Scans the built site's visible text for terms that must never appear (playbook sections 1 and 10). Run: npm run test:banned
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'node-html-parser';

const dist = path.join(process.cwd(), 'dist');
const errors = [];

const RULES = [
  [/\bresellers?\b/i, 'the word "reseller"'],
  [new RegExp(['indo', 'kris' + 'na'].join('\\s?'), 'i'), 'entity isolation (another group entity)'],
  [/\bCPA\b/, '"CPA"'],
  [/FCA,\s*CISA|CISA,\s*CDPSE|CDPSE,\s*CFE/, 'credential line not in the locked middle-dot form'],
  [/\b(?:the )?leading\b|\btop[- ]rated\b|\bno\.? ?1\b|\bexclusive\b|\bunparalleled\b|\bworld[- ]class\b|\bcutting[- ]edge\b|\bgame[- ]chang(?:er|ing)\b|\bthe best\b|\bpremier\b/i, 'superlative or ranking claim'],
  [/\bonly (?:zoho )?partner\b/i, '"only partner" claim'],
  [/\b300\+|\b20\+ Zoho|\b7\+ years|four countries/i, 'unconfirmed statistic'],
  [/\bAustralia\b/, 'market not confirmed by the owner (Singapore confirmed 16 Oct 2026)'],
  [/(?:₹\s?\d|\bRs\.?\s?\d|\bINR\s?\d|\bUSD\s?\d|\$\s?\d|\bIDR\s?\d)/i, 'price figure'],
  [/localhost|127\.0\.0\.1|undefined|\[object Object\]/, 'build artefact'],
  // Zoho ERP: verified live 04 Nov 2026 (launched in India 23 Jan 2026; zoho.com/blog/erp/erp-software-for-india.html). Rule lifted.
  [/—/, 'em dash'],
  [/\bZOHO\b/, '"ZOHO" in capitals (only inside official badges; write "Zoho")'],
  [/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, 'emoji'],
];

function* walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (['_astro', 'og', 'images', 'fonts', 'brand', 'admin'].includes(e.name)) continue;
      yield* walk(p);
    } else yield p;
  }
}

/** Claim C3 is allowed only when the owner has confirmed it and the build sets PUBLIC_CLAIM_C3=true (src/lib/site.ts CLAIMS). */
const C3 = 'Leading Zoho Partner in India, Indonesia and Japan';
const c3On = process.env.PUBLIC_CLAIM_C3 === 'true';
const scrub = (s) => (c3On ? s.split(C3).join(' ') : s);

let pages = 0;
for (const f of walk(dist)) {
  if (!f.endsWith('.html')) continue;
  const r = path.relative(dist, f).split(path.sep).join('/');
  const url = r === 'index.html' ? '/' : '/' + r.replace(/index\.html$/, '').replace(/\.html$/, '/');
  const doc = parse(fs.readFileSync(f, 'utf8'));
  // Structured data is read by search and answer engines, so it is held to the same rules as visible text.
  const ld = doc.querySelectorAll('script[type="application/ld+json"]').map((n) => n.text);
  doc.querySelectorAll('script, style').forEach((n) => n.remove());
  // alt text, title and description count as visible text too
  const extra = [...ld, doc.querySelector('title')?.text ?? '', ...doc.querySelectorAll('img').map((i) => i.getAttribute('alt') ?? ''), doc.querySelector('meta[name="description"]')?.getAttribute('content') ?? ''];
  const text = scrub((doc.text + ' ' + extra.join(' ')).replace(/\s+/g, ' '));
  pages++;
  for (const [re, label] of RULES) {
    const m = text.match(re);
    if (m) errors.push(`${url}: ${label} (found "${m[0]}" ...${text.slice(Math.max(0, m.index - 30), m.index + 40)}...)`);
  }
}
// Generated text files are public too: llms.txt, the RSS feed and the sitemap.
for (const f of ['llms.txt', 'blogs/feed.xml', 'sitemap.xml']) {
  const text = scrub(fs.readFileSync(path.join(dist, f), 'utf8').replace(/\s+/g, ' '));
  pages++;
  for (const [re, label] of RULES) {
    const m = text.match(re);
    if (m) errors.push(`/${f}: ${label} (found "${m[0]}")`);
  }
}
for (const e of errors) console.log('ERROR ' + e);
console.log(`${pages} pages scanned, ${errors.length} problems`);
process.exit(errors.length ? 1 : 0);
