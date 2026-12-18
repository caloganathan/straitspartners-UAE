// Checks every row of redirects/redirect-map.csv over real HTTP against a running site.
//   node scripts/test-redirects-live.mjs http://127.0.0.1:8788      (local: npx wrangler dev)
//   node scripts/test-redirects-live.mjs https://straitspartners.in     (production, after cutover; nightly in CI)
// Asserts: the stated status, the stated Location, one hop, no ?lang= left. Exit code 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';

const base = (process.argv[2] ?? 'http://127.0.0.1:8788').replace(/\/$/, '');
const csv = fs.readFileSync(path.join(process.cwd(), 'redirects/redirect-map.csv'), 'utf8').trim().split(/\r?\n/).slice(1);

function parseLine(l) {
  const out = [];
  let cur = '';
  let q = false;
  for (const ch of l) {
    if (ch === '"') q = !q;
    else if (ch === ',' && !q) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

const rows = csv.map(parseLine).filter(([src, dst]) => !src.includes('*') && !dst.startsWith('('));
let failed = 0;
let checked = 0;
const fail = (msg) => {
  failed++;
  console.log('FAIL ' + msg);
};

async function get(p) {
  const res = await fetch(base + p, { redirect: 'manual', headers: { 'User-Agent': 'straitspartners-redirect-test' } });
  return res;
}

// A Cloudflare challenge means the edge blocked the request, not that the site is broken.
// Say so plainly instead of reporting a misleading "expected 200, got 403".
function isChallenge(res) {
  return res.status === 403 && (res.headers.get('cf-mitigated') ?? '').includes('challenge');
}

// Run in small parallel batches
const queue = [...rows];
async function worker() {
  while (queue.length) {
    const [src, dst, status] = queue.shift();
    checked++;
    try {
      const res = await get(src);
      if (isChallenge(res)) {
        fail(`${src} was answered with a Cloudflare challenge (cf-mitigated: challenge), not by the site`);
        continue;
      }
      if (status === '301') {
        if (res.status !== 301) {
          fail(`${src} expected 301, got ${res.status}`);
          continue;
        }
        const loc = new URL(res.headers.get('location'), base);
        const got = loc.pathname + loc.search;
        if (got !== dst) fail(`${src} -> ${got}, expected ${dst}`);
        if (loc.search.includes('lang=')) fail(`${src} keeps ?lang in ${got}`);
        const second = await get(got);
        if (second.status !== 200) fail(`${src} -> ${got} is not a final 200 page (status ${second.status}); chain or broken target`);
      } else if (status === '200') {
        if (res.status !== 200) fail(`${src} expected 200, got ${res.status}`);
      } else if (status === '410') {
        if (res.status !== 410) fail(`${src} expected 410, got ${res.status}`);
      }
      // feed and sitemap targets are not HTML but must be 200 too (covered above through `second`)
      await res.arrayBuffer().catch(() => {});
    } catch (e) {
      fail(`${src} request error: ${e.message}`);
    }
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
console.log(`${checked} URLs checked against ${base}: ${failed} failures`);
process.exit(failed ? 1 : 0);
