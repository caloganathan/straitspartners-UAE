// Runs after `astro build`. Fails loudly if the build produced no sitemap, robots, llms.txt, feed or 404 page.
import fs from 'node:fs';
import path from 'node:path';

const dist = path.join(process.cwd(), 'dist');
for (const f of ['sitemap.xml', 'robots.txt', 'llms.txt', 'blogs/feed.xml', '404.html']) {
  if (!fs.existsSync(path.join(dist, f))) throw new Error(`build output is missing ${f}`);
}
console.log('post-build ok');
