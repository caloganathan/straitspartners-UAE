// Nightly production check: every sitemap URL returns 200 with a self-referencing canonical and exactly one H1.
//   node scripts/check-sitemap-live.mjs https://straitspartners.in
const base = (process.argv[2] ?? 'https://straitspartners.in').replace(/\/$/, '');
const xml = await (await fetch(base + '/sitemap.xml')).text();
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (!urls.length) {
  console.log('FAIL sitemap has no URLs');
  process.exit(1);
}
let failed = 0;
const queue = [...urls];
async function worker() {
  while (queue.length) {
    const u = queue.shift();
    const path = new URL(u).pathname;
    try {
      const res = await fetch(base + path, { redirect: 'manual' });
      // A Cloudflare challenge means the edge blocked the request, not that the page is broken.
      if (res.status === 403 && (res.headers.get('cf-mitigated') ?? '').includes('challenge')) {
        failed++;
        console.log(`FAIL ${path} was answered with a Cloudflare challenge (cf-mitigated: challenge), not by the site`);
        continue;
      }
      if (res.status !== 200) {
        failed++;
        console.log(`FAIL ${path} status ${res.status}`);
        continue;
      }
      const html = await res.text();
      const canon = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
      if (canon !== u) {
        failed++;
        console.log(`FAIL ${path} canonical ${canon} != ${u}`);
      }
      const h1 = (html.match(/<h1[\s>]/g) || []).length;
      if (h1 !== 1) {
        failed++;
        console.log(`FAIL ${path} has ${h1} h1`);
      }
    } catch (e) {
      failed++;
      console.log(`FAIL ${path} ${e.message}`);
    }
  }
}
await Promise.all(Array.from({ length: 6 }, worker));
console.log(`${urls.length} sitemap URLs checked on ${base}: ${failed} failures`);
process.exit(failed ? 1 : 0);
