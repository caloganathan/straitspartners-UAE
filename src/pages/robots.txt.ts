import { abs } from '@/lib/site';

/**
 * Search and answer crawlers are allowed. AI answer engines are named explicitly so they can cite the site (owner brief, 16 Oct 2026).
 * Parameter URLs are never blocked: Google must be able to crawl old ?p= and ?page_id= links to see their 301.
 */
export function GET() {
  const ai = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'PerplexityBot', 'Google-Extended', 'Applebot-Extended'];
  const body = `User-agent: *
Allow: /
Disallow: /api/
Disallow: /admin/

${ai.map((a) => `User-agent: ${a}`).join('\n')}
Allow: /
Disallow: /api/
Disallow: /admin/

Sitemap: ${abs('/sitemap.xml')}
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
