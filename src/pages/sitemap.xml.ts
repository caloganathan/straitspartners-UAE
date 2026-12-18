import { getCollection } from 'astro:content';
import { abs, AR_PAIRS } from '@/lib/site';
import LASTMOD from '@/data/lastmod.json';

const lm = LASTMOD as Record<string, string>;
/** hreflang alternates (xhtml:link) for pages that exist in English and Arabic. */
const EN_OF: Record<string, string> = Object.fromEntries(Object.entries(AR_PAIRS).map(([en, ar]) => [ar, en]));
const links = (loc: string) => {
  const en = AR_PAIRS[loc] ? loc : EN_OF[loc];
  if (!en) return '';
  return `<xhtml:link rel="alternate" hreflang="en" href="${abs(en)}"/><xhtml:link rel="alternate" hreflang="ar" href="${abs(AR_PAIRS[en])}"/><xhtml:link rel="alternate" hreflang="x-default" href="${abs(en)}"/>`;
};
const day = (d: Date) => d.toISOString().slice(0, 10);
/** The later of the page's own last change (git, scripts/build-lastmod.mjs) and the newest item it lists. */
const latest = (...d: (string | undefined)[]) => d.filter(Boolean).sort().at(-1);

/** Indexable pages only (the thanks page and 404 are noindex and excluded). */
export async function GET() {
  const [articles, products, services, cases] = await Promise.all([getCollection('articles'), getCollection('products'), getCollection('services'), getCollection('caseStudies')]);
  const entries: { loc: string; lastmod?: string }[] = [
    ...['/', '/about/', '/contact/', '/free-n8n-workflows/', '/privacy-policy/', '/requirement-finder/', '/zoho-ai/', '/editorial-policy/', '/zoho-partner-uae/', '/ar/', '/ar/services/', '/ar/zoho-partner-uae/', '/ar/about/', '/ar/contact/'].map((loc) => ({ loc, lastmod: lm[loc] })),
    { loc: '/services/', lastmod: latest(lm['/services/'], ...services.map((s) => day(s.data.dateReviewed))) },
    { loc: '/zoho-products/', lastmod: latest(lm['/zoho-products/'], ...products.map((p) => day(p.data.dateReviewed))) },
    { loc: '/blogs/', lastmod: latest(lm['/blogs/'], ...articles.map((a) => day(a.data.updated))) },
    ...services.map((s) => ({ loc: `/services/${s.id}/`, lastmod: s.data.dateReviewed.toISOString().slice(0, 10) })),
    ...products.map((p) => ({ loc: `/zoho-products/${p.id}/`, lastmod: p.data.dateReviewed.toISOString().slice(0, 10) })),
    ...articles.map((a) => ({ loc: `/blogs/${a.id}/`, lastmod: a.data.updated.toISOString().slice(0, 10) })),
    ...(cases.length ? [{ loc: '/case-studies/', lastmod: latest(...cases.map((c) => day(c.data.date))) }] : []),
    ...cases.map((c) => ({ loc: `/case-studies/${c.id}/`, lastmod: c.data.date.toISOString().slice(0, 10) })),
  ];
  // Every entry carries a true lastmod (SEO handoff v2, task 4): fail the build rather than ship one without.
  const missing = entries.filter((e) => !e.lastmod).map((e) => e.loc);
  if (missing.length) throw new Error(`sitemap: no lastmod for ${missing.join(', ')} (add it to scripts/build-lastmod.mjs)`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.map((e) => `<url><loc>${abs(e.loc)}</loc><lastmod>${e.lastmod}</lastmod>${links(e.loc)}</url>`).join('\n')}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
