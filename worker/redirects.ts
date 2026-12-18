/**
 * Pure redirect logic (no Cloudflare APIs), so it can be unit-tested against redirect-map.csv.
 * Order: exact legacy rows (and ?p= / ?page_id= ids) -> patterns and 410s -> trailing slash.
 * Every legacy URL resolves in ONE hop to a live page, or returns 410 when it was retired on purpose.
 */
export interface RedirectResult {
  status: 301 | 410;
  location?: string;
}

/** Query parameters that are legacy routing, not campaign data. Everything else (utm_*) is kept. */
const LEGACY_PARAMS = new Set(['p', 'page_id', 'cat', 'tag', 's', 'replytocom']);

/** A pattern maps to a destination path, or null for 410 Gone. */
const PATTERNS: [RegExp, (m: RegExpMatchArray) => string | null][] = [
  [/^\/(wp-admin(\/.*)?|wp-login\.php|xmlrpc\.php|wp-json(\/.*)?|wp-includes(\/.*)?|wp-content(\/.*)?|wp-comments-post\.php)$/, () => null],
  [/^\/wp-sitemap.*\.xml$/, () => '/sitemap.xml'],
  [/^\/index\.php$/, () => '/'],
  [/^\/author(\/.*)?$/, () => '/about/'],
  [/^\/team\/.+/, () => '/about/'],
  // Tag archives were retired, not moved: 410 (a many-to-one 301 to /blogs/ reads as a soft 404). Categories keep the 301:
  // /blogs/ is their topical equivalent. Placed before the feed rule so /tag/x/feed/ is also 410. SEO handoff v2, task 7.
  [/^\/tag\/.+/, () => null],
  [/^\/category\/.+/, () => '/blogs/'],
  [/^\/page\/\d+\/?$/, () => '/blogs/'],
  [/^\/blogs\/page\/\d+\/?$/, () => '/blogs/'],
  [/^\/(.+\/)?feed\/?$/, () => '/blogs/feed.xml'],
  [/^\/comments\/feed\/?$/, () => '/blogs/feed.xml'],
  // Dated WordPress post URLs that are not in the exact table: send the reader to the article index.
  [/^\/20\d\d\/\d\d\/(\d\d\/)?[^/]+\/?$/, () => '/blogs/'],
];

export type RedirectTable = Record<string, string>;

/** Collapses leading slashes so a path such as //host/x can never be read as a protocol-relative URL. */
export const safePath = (p: string) => p.replace(/^\/{2,}/, '/');

export function resolveRedirect(url: URL, table: RedirectTable): RedirectResult | null {
  const q = url.searchParams;
  const pathname = safePath(url.pathname);
  // Always build targets from the origin string plus a clean path, never from a user-controlled value on its own.
  const at = (p: string) => new URL(url.origin + safePath(p));
  const wpId = pathname === '/' ? (q.has('p') ? `p=${q.get('p')}` : q.has('page_id') ? `page_id=${q.get('page_id')}` : null) : null;
  const hit = (wpId && table[`/?${wpId}`]) || table[pathname];
  const keep = (to: URL) => {
    q.forEach((v, k) => {
      if (!LEGACY_PARAMS.has(k)) to.searchParams.append(k, v);
    });
    return to.pathname + to.search;
  };

  if (hit === '#gone') return { status: 410 };
  if (hit) return { status: 301, location: keep(at(hit)) };

  for (const [re, dest] of PATTERNS) {
    const m = pathname.match(re);
    if (m) {
      const d = dest(m);
      if (d === null) return { status: 410 };
      return { status: 301, location: keep(at(d)) };
    }
  }

  const last = pathname.split('/').pop() ?? '';
  if (!pathname.endsWith('/') && !last.includes('.')) {
    return { status: 301, location: keep(at(pathname + '/')) };
  }
  // A path that only differed by extra leading slashes still gets its clean address.
  if (pathname !== url.pathname) return { status: 301, location: keep(at(pathname)) };
  return null;
}
