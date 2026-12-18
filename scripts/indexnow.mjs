// Tells Bing and other IndexNow engines about new or changed pages (Bing feeds Copilot and ChatGPT search).
//   node scripts/indexnow.mjs                          every URL in the live sitemap
//   node scripts/indexnow.mjs https://straitspartners.in/x/ ...   explicit URLs
//   node scripts/indexnow.mjs --since <git-ref>        only the pages whose own source changed since <git-ref>
//                                                      (post-deploy workflow; SEO handover v2, AEO-08)
//   add --dry-run to print the URL list without submitting
// Run only AFTER cutover, when the production site serves the key file. The key file lives in public/<key>.txt
// (public by design: engines fetch it to verify ownership).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { SOURCES } from './build-lastmod.mjs';

const root = process.cwd();
const HOST = 'straitspartners.in';
const keyFile = fs.readdirSync(path.join(root, 'public')).find((f) => /^[a-f0-9]{32}\.txt$/.test(f));
if (!keyFile) throw new Error('IndexNow key file not found in public/');
const key = keyFile.replace('.txt', '');

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const sinceAt = args.indexOf('--since');
const since = sinceAt >= 0 ? args[sinceAt + 1] : null;

/** Page URLs whose own source files changed between <ref> and HEAD (content collections and the core pages' files). */
export function changedUrls(ref) {
  const files = execFileSync('git', ['diff', '--name-only', ref, 'HEAD', '--', 'src/content', 'src/pages', 'src/lib/jobs.ts', 'src/data/finder.json'], { cwd: root, encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);
  const out = new Set();
  const COLLECTIONS = { articles: '/blogs/', products: '/zoho-products/', services: '/services/', 'case-studies': '/case-studies/' };
  for (const f of files) {
    const m = f.match(/^src\/content\/([^/]+)\/([^/]+)\.md$/);
    if (m && COLLECTIONS[m[1]]) {
      out.add(`${COLLECTIONS[m[1]]}${m[2]}/`);
      out.add(COLLECTIONS[m[1]]); // the hub lists it
      continue;
    }
    for (const [url, srcs] of Object.entries(SOURCES)) if (srcs.includes(f)) out.add(url === '/careers/*' ? '/careers/' : url);
  }
  return [...out].map((p) => `https://${HOST}${p}`);
}

let urls = args.filter((a, i) => /^https:\/\//.test(a) && args[i - 1] !== '--since');
if (since) urls = changedUrls(since);
else if (!urls.length) {
  const xml = await (await fetch(`https://${HOST}/sitemap.xml`)).text();
  urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
}
if (!urls.length) {
  console.log('No URLs to submit.');
  process.exit(0);
}
if (dryRun) {
  console.log(urls.join('\n'));
  console.log(`IndexNow (dry run): ${urls.length} URLs`);
  process.exit(0);
}
const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: HOST, key, keyLocation: `https://${HOST}/${key}.txt`, urlList: urls }),
});
console.log(`IndexNow: ${urls.length} URLs submitted, response ${res.status}`);
process.exit(res.ok || res.status === 202 ? 0 : 1);
