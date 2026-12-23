// Tells Bing and other IndexNow engines about new or changed pages (Bing feeds Copilot and ChatGPT search).
//   node scripts/indexnow.mjs                          every URL in the live sitemap
//   node scripts/indexnow.mjs https://straitspartners.ae/x/ ...   explicit URLs
//   node scripts/indexnow.mjs --since <git-ref>        only the pages whose own source changed since <git-ref>
//                                                      (post-deploy workflow; SEO handover v2, AEO-08); a change to
//                                                      shared pages, layouts or data submits the whole sitemap
//   add --dry-run to print the URL list without submitting
// Stops with an error when the live site does not serve the key file, so a lost key is seen, not skipped.
// The key file lives in public/<key>.txt (public by design: engines fetch it to verify ownership).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const HOST = 'straitspartners.ae';
const keyFile = fs.readdirSync(path.join(root, 'public')).find((f) => /^[a-f0-9]{32}\.txt$/.test(f));
if (!keyFile) throw new Error('IndexNow key file not found in public/');
const key = keyFile.replace('.txt', '');

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const sinceAt = args.indexOf('--since');
const since = sinceAt >= 0 ? args[sinceAt + 1] : null;

const COLLECTIONS = { articles: '/blogs/', products: '/zoho-products/', services: '/services/', 'case-studies': '/case-studies/' };

/**
 * Pages to submit for a list of changed files. Content entries map to their page and hub. Anything else that shapes a page
 * (src/pages, including Arabic, plus src/lib, layouts, components, data) has no one-to-one URL, so it returns null: submit the sitemap.
 */
export function pathsFor(files) {
  const out = new Set();
  for (const f of files) {
    const m = f.match(/^src\/content\/([^/]+)\/([^/]+)\.md$/);
    if (!m || !COLLECTIONS[m[1]]) return null;
    out.add(`${COLLECTIONS[m[1]]}${m[2]}/`);
    out.add(COLLECTIONS[m[1]]); // the hub lists it
  }
  return [...out];
}

const changedFiles = (ref) => execFileSync('git', ['diff', '--name-only', ref, 'HEAD', '--', 'src', ':!src/styles'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);

const liveSitemap = async () => {
  const res = await fetch(`https://${HOST}/sitemap.xml`);
  if (!res.ok) throw new Error(`sitemap.xml answered ${res.status}`);
  return [...(await res.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
};

async function main() {
  let urls = args.filter((a, i) => /^https:\/\//.test(a) && args[i - 1] !== '--since');
  if (since) urls = pathsFor(changedFiles(since))?.map((p) => `https://${HOST}${p}`) ?? (await liveSitemap());
  else if (!urls.length) urls = await liveSitemap();
  if (!urls.length) {
    console.log('No URLs to submit.');
    process.exit(0);
  }
  if (dryRun) {
    console.log(urls.join('\n'));
    console.log(`IndexNow (dry run): ${urls.length} URLs`);
    process.exit(0);
  }
  const served = await fetch(`https://${HOST}/${key}.txt`);
  if (!served.ok || (await served.text()).trim() !== key) throw new Error(`https://${HOST}/${key}.txt is not served as the key (HTTP ${served.status})`);
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key, keyLocation: `https://${HOST}/${key}.txt`, urlList: urls }),
  });
  console.log(`IndexNow: ${urls.length} URLs submitted, response ${res.status}`);
  process.exit(res.ok || res.status === 202 ? 0 : 1);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
