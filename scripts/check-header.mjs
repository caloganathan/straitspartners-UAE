// Header layout check: fails if any visible header control overlaps another or leaves the viewport.
// Serves dist/ with a tiny static server, opens real pages in Chromium at many widths, measures the boxes.
// Usage: npm run build && npm run test:header      (Chromium: npx playwright install chromium, once)
// KEEP IDENTICAL in both repos (straitspartners-v3 and straitspartners-UAE); PAGES adapts by existence.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { chromium } from '@playwright/test';

const DIST = join(process.cwd(), 'dist');
const WIDTHS = [360, 390, 520, 640, 768, 900, 1024, 1100, 1200, 1279, 1280, 1366, 1440, 1536, 1599, 1600, 1700, 1920, 2000, 2560];
const CANDIDATES = ['/', '/zoho-ai/', '/about/', '/zoho-products/', '/ar/', '/ar/about/'];
const PAGES = CANDIDATES.filter((p) => existsSync(join(DIST, p, 'index.html')));
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

const server = createServer((req, res) => {
  let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  let file = join(DIST, path);
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) { res.writeHead(404).end('nf'); return; }
  res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] } : {});
const problems = [];
for (const path of PAGES) {
  for (const w of WIDTHS) {
    const page = await browser.newPage({ viewport: { width: w, height: 800 } });
    await page.goto(base + path, { waitUntil: 'load' });
    const boxes = await page.evaluate(() => {
      const row = document.querySelector('.site-header .header-row');
      const kids = [...row.querySelectorAll(':scope > *, .header-actions > *')].filter((e) => !e.classList.contains('header-actions'));
      return kids
        .filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden')
        .map((e) => { const r = e.getBoundingClientRect(); return { n: e.className.split(' ')[0] || e.tagName, l: r.left, r: r.right, t: r.top, b: r.bottom }; });
    });
    for (const b of boxes) {
      if (b.l < -0.5 || b.r > w + 0.5) problems.push(`${path} @${w}: "${b.n}" leaves the screen (${Math.round(b.l)}..${Math.round(b.r)})`);
    }
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], c = boxes[j];
        const overlapX = Math.min(a.r, c.r) - Math.max(a.l, c.l);
        const overlapY = Math.min(a.b, c.b) - Math.max(a.t, c.t);
        if (overlapX > 0.5 && overlapY > 0.5) problems.push(`${path} @${w}: "${a.n}" overlaps "${c.n}" by ${Math.round(overlapX)}px`);
      }
    }
    const scroll = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (scroll > 1) problems.push(`${path} @${w}: page scrolls sideways by ${scroll}px`);
    await page.close();
  }
}
await browser.close();
server.close();
console.log(`header check: ${PAGES.length} pages x ${WIDTHS.length} widths`);
if (problems.length) {
  console.error(problems.slice(0, 40).join('\n'));
  console.error(`${problems.length} header problem(s)`);
  process.exit(1);
}
console.log('header ok');
