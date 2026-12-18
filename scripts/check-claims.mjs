// Checks the partner-claim placement rules in the built site (owner brief, 16 Oct 2026). Run: npm run test:claims
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'node-html-parser';

const dist = path.join(process.cwd(), 'dist');
const C1 = 'Zoho Authorised Partner';
const C2 = 'Zoho Finance Premium Partner';
const C3 = 'Leading Zoho Partner in India, Indonesia and Japan';
const c3On = process.env.PUBLIC_CLAIM_C3 === 'true';
const errors = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);

function* pages(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (['_astro', 'og', 'images', 'fonts', 'brand', 'admin', 'pagefind'].includes(e.name)) continue;
      yield* pages(p);
    } else if (e.name === 'index.html') yield p;
  }
}

let usSpelling = 0;
let n = 0;
for (const f of pages(dist)) {
  const url = '/' + path.relative(dist, path.dirname(f)).split(path.sep).join('/') + '/';
  const page = url === '//' ? '/' : url;
  const doc = parse(fs.readFileSync(f, 'utf8'));
  if (doc.querySelector('meta[name="robots"]')?.getAttribute('content')?.includes('noindex')) continue;
  n++;
  const footer = doc.querySelector('.footer-partner')?.text ?? '';
  if (!footer.includes(C1) || !footer.includes(C2)) err(page, 'footer partner line is missing C1 or C2');
  const ld = doc.querySelectorAll('script[type="application/ld+json"]').map((s) => s.text).join(' ');
  if (!ld.includes('"ProgramMembership"')) err(page, 'Organization schema lacks partner ProgramMembership');
  doc.querySelectorAll('script, style').forEach((s) => s.remove());
  const text = doc.text.replace(/\s+/g, ' ');
  usSpelling += (text.match(/Zoho Authorized Partner/g) ?? []).length;
  if (!c3On && text.includes(C3)) err(page, 'claim C3 is visible but PUBLIC_CLAIM_C3 is not set');
  if (page === '/') {
    const title = doc.querySelector('title')?.text ?? '';
    const desc = doc.querySelector('meta[name="description"]')?.getAttribute('content') ?? '';
    if (!title.includes(C1) && !title.includes(C2)) err(page, 'home title must carry C1 or C2');
    if (title.length > 60) err(page, `home title is ${title.length} characters (max 60)`);
    if (!desc.includes(C1) || !desc.includes(C2)) err(page, 'home meta description must carry C1 and C2');
    if (desc.length > 155) err(page, `home meta description is ${desc.length} characters (max 155)`);
    const strip = doc.querySelector('.proof-strip')?.text ?? '';
    if (!strip.includes(C1) || !strip.includes(C2)) err(page, 'hero proof strip must carry C1 and C2 as text');
  }
}
// The US spelling appears once in visible copy (one FAQ question); badge alt text is exempt (it must match the badge).
if (usSpelling !== 1) err('site', `"Zoho Authorized Partner" appears ${usSpelling} times in visible copy (expected exactly 1, in an FAQ question)`);
const llms = fs.readFileSync(path.join(dist, 'llms.txt'), 'utf8');
if (!llms.includes(C1) || !llms.includes(C2)) err('/llms.txt', 'partner block must carry C1 and C2');
if ((llms.match(/Zoho Authorized Partner/g) ?? []).length !== 1) err('/llms.txt', 'the US spelling must appear exactly once');

for (const e of errors) console.log('ERROR ' + e);
console.log(`${n} indexable pages checked for partner claims, ${errors.length} problems`);
process.exit(errors.length ? 1 : 0);
