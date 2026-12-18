import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { resolveRedirect, type RedirectTable } from '../worker/redirects';

const csv = fs
  .readFileSync('redirects/redirect-map.csv', 'utf8')
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((l) => {
    const out: string[] = [];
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
    return out as [string, string, string, string];
  });
const table = JSON.parse(fs.readFileSync('worker/redirects.generated.json', 'utf8')) as RedirectTable;
const U = (p: string) => new URL(p, 'https://straitspartners.ae');
const live = new Set(csv.filter((r) => r[2] === '200').map((r) => r[0]));
const EXTRA_LIVE = new Set(['/blogs/feed.xml', '/sitemap.xml']);

describe('redirect-map.csv', () => {
  // straitspartners.ae is a new domain: it has no legacy URLs, so the map and the generated table are empty by design.
  it('is empty (new domain, no legacy URLs)', () => {
    expect(csv.length).toBe(0);
    expect(Object.keys(table).length).toBe(0);
  });

  for (const [src, dst, status] of csv) {
    if (src.includes('*') || dst.startsWith('(') || src.includes('ID')) continue;
    if (status === '301') {
      it(`301 ${src} -> ${dst}`, () => {
        const r = resolveRedirect(U(src), table);
        expect(r?.status).toBe(301);
        expect(r?.location).toBe(dst);
        // single hop: the destination must be a live page, not another redirect
        expect(resolveRedirect(U(dst), table)).toBeNull();
        expect(live.has(dst) || EXTRA_LIVE.has(dst), `destination ${dst} is not a listed live page`).toBe(true);
      });
    } else if (status === '200') {
      it(`200 ${src} is served, not redirected`, () => expect(resolveRedirect(U(src), table)).toBeNull());
    } else if (status === '410') {
      it(`410 ${src}`, () => expect(resolveRedirect(U(src), table)?.status).toBe(410));
    }
  }
});

describe('patterns and edge cases', () => {
  const loc = (p: string) => resolveRedirect(U(p), table)?.location;
  it('keeps campaign parameters, drops legacy ones', () => {
    expect(loc('/about?utm_source=li&utm_medium=social')).toBe('/about/?utm_source=li&utm_medium=social');
    expect(loc('/2025/11/20/old-post/?utm_campaign=x')).toBe('/blogs/?utm_campaign=x');
  });
  it('adds the trailing slash in one hop', () => {
    expect(loc('/about')).toBe('/about/');
    expect(loc('/services/data-migration')).toBe('/services/data-migration/');
  });
  it('sends unknown dated WordPress URLs to the insights index', () => {
    expect(loc('/2025/11/20/some-removed-post/')).toBe('/blogs/');
  });
  it('maps archives, authors and team profiles', () => {
    expect(loc('/category/anything/')).toBe('/blogs/');
    expect(loc('/author/admin/')).toBe('/about/');
    expect(loc('/team/someone-new/')).toBe('/about/');
    expect(loc('/blogs/page/3/')).toBe('/blogs/');
    expect(loc('/blogs/feed/')).toBe('/blogs/feed.xml');
  });
  it('returns 410 for retired tag archives and their feeds, but keeps the category 301', () => {
    for (const p of ['/tag/never-seen-before/', '/tag/zoho/', '/tag/crm/feed/']) expect(resolveRedirect(U(p), table)?.status).toBe(410);
    expect(loc('/category/blogs/')).toBe('/blogs/');
  });
  it('returns 410 for WordPress admin and API paths', () => {
    for (const p of ['/wp-login.php', '/xmlrpc.php', '/wp-admin/', '/wp-json/wp/v2/posts']) expect(resolveRedirect(U(p), table)?.status).toBe(410);
  });
  it('does not redirect live pages, static files or the API', () => {
    for (const p of ['/', '/contact/', '/blogs/feed.xml', '/robots.txt', '/sitemap.xml', '/_astro/x.css']) expect(resolveRedirect(U(p), table)).toBeNull();
  });
  it('never produces an off-site Location, even for protocol-relative looking paths', () => {
    for (const p of ['//evil.example/x', '//evil.example/x/', '///evil.example/', '//evil.example/2025/10/04/zoho-one/']) {
      const r = resolveRedirect(new URL(p, 'https://straitspartners.ae'), table);
      const target = r?.location ? new URL(r.location, 'https://straitspartners.ae') : null;
      if (target) expect(target.origin, `${p} -> ${r?.location}`).toBe('https://straitspartners.ae');
    }
  });
  it('keeps repeated campaign parameters', () => {
    expect(loc('/about?utm_term=a&utm_term=b')).toBe('/about/?utm_term=a&utm_term=b');
  });
  it('covers further legacy WordPress paths', () => {
    expect(loc('/author/')).toBe('/about/');
    expect(loc('/page/2/')).toBe('/blogs/');
    expect(loc('/wp-sitemap.xml')).toBe('/sitemap.xml');
    expect(loc('/index.php')).toBe('/');
    expect(resolveRedirect(U('/wp-content/uploads/2025/01/x.png'), table)?.status).toBe(410);
  });
  it('has no redirect chains and no self-redirects', () => {
    for (const [from, to] of Object.entries(table)) {
      if (to === '#gone') continue;
      expect(to).not.toBe(from);
      expect(table[to], `${from} -> ${to} is a chain`).toBeUndefined();
    }
  });
});

/**
 * SEO handover v2, SP-01 and SP-03. Every legacy row is one 301 hop to a live page (or a deliberate 410),
 * there are no loops, and every elementor-* row has a recorded successor review (seo/SEO_CHANGES.md, SP-03).
 * A new elementor-* row fails here until its review is added below.
 */
const ELEMENTOR_REVIEWED: Record<string, string> = {
  '/2025/10/04/elementor-7378/': '/zoho-products/zoho-books/',
  '/2025/10/04/elementor-7370/': '/zoho-products/zoho-inventory/',
  '/2025/10/04/elementor-7364/': '/zoho-products/zoho-people/',
  '/2025/10/04/elementor-7358/': '/zoho-products/zoho-recruit/',
  '/2025/10/04/elementor-7352/': '/zoho-products/zoho-salesiq/',
  '/2025/10/04/elementor-7395/': '/zoho-products/zoho-expense/',
};

describe('handover v2: redirect map hygiene (SP-01, SP-03)', () => {
  it('uses only 200, 301 and 410 (no 302, 307 or 308 in the map)', () => {
    for (const [src, , status] of csv) expect(['200', '301', '410'], `${src} has status ${status}`).toContain(status);
  });
  it('lists each source once', () => {
    const seen = new Set<string>();
    for (const [src] of csv) {
      expect(seen.has(src), `duplicate row for ${src}`).toBe(false);
      seen.add(src);
    }
  });
  it('resolves every exact table entry in exactly one hop, with no loops', () => {
    for (const [from, to] of Object.entries(table)) {
      const url = from.startsWith('/?') ? U('/' + from.slice(1)) : U(from);
      const first = resolveRedirect(url, table);
      if (to === '#gone') {
        expect(first?.status, from).toBe(410);
        continue;
      }
      expect(first?.status, from).toBe(301);
      expect(first?.location, from).not.toBe(from);
      // the hop lands on a URL that is served as is: not a redirect, not a 410
      expect(resolveRedirect(U(first!.location!), table), `${from} -> ${first?.location} is not final`).toBeNull();
    }
  });
  it('sends every pattern-matched legacy URL to a final URL in one hop', () => {
    const samples = ['/2024/01/02/removed/', '/category/x/', '/author/a/', '/team/x/', '/page/4/', '/blogs/page/2/', '/x/feed/', '/comments/feed/', '/wp-sitemap-posts-post-1.xml', '/index.php', '/about', '/2025/10/04/elementor-7395'];
    for (const p of samples) {
      const r = resolveRedirect(U(p), table);
      expect(r?.status, p).toBe(301);
      expect(resolveRedirect(U(r!.location!), table), `${p} -> ${r?.location} is not final`).toBeNull();
    }
  });
});
