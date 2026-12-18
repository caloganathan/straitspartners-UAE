import { getCollection } from 'astro:content';
import { SITE, abs } from '@/lib/site';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function GET() {
  const items = (await getCollection('articles')).sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${esc(SITE.name)} insights</title>
<link>${abs('/blogs/')}</link>
<description>${esc('Practical guides on Zoho from Straits Partners.')}</description>
<language>en</language>
<atom:link href="${abs('/blogs/feed.xml')}" rel="self" type="application/rss+xml" />
${items
  .map(
    (a) => `<item>
<title>${esc(a.data.title)}</title>
<link>${abs(`/blogs/${a.id}/`)}</link>
<guid isPermaLink="true">${abs(`/blogs/${a.id}/`)}</guid>
<pubDate>${a.data.date.toUTCString()}</pubDate>
<description>${esc(a.data.description)}</description>
</item>`,
  )
  .join('\n')}
</channel>
</rss>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
