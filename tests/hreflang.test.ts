import { describe, expect, it } from 'vitest';
import { AE_ORIGIN, AR_OF, IN_ORIGIN, SHARED_PATHS, hreflangCluster } from '../src/lib/hreflang';

const pathOf = (href: string) => href.replace(AE_ORIGIN, '').replace(IN_ORIGIN, '');
const key = (c: { hreflang: string; href: string }[]) => JSON.stringify([...c].sort((a, b) => a.hreflang.localeCompare(b.hreflang)));

describe('cross-domain hreflang cluster', () => {
  it('home: .in for India, .ae for the Gulf, Arabic page, x-default .in', () => {
    const c = hreflangCluster('/');
    expect(c).toContainEqual({ hreflang: 'en-IN', href: `${IN_ORIGIN}/` });
    expect(c).toContainEqual({ hreflang: 'en-AE', href: `${AE_ORIGIN}/` });
    expect(c).toContainEqual({ hreflang: 'en-SA', href: `${AE_ORIGIN}/` });
    expect(c).toContainEqual({ hreflang: 'ar', href: `${AE_ORIGIN}/ar/` });
    expect(c).toContainEqual({ hreflang: 'x-default', href: `${IN_ORIGIN}/` });
  });

  it('is identical whichever member of the cluster asks (reciprocity)', () => {
    for (const p of [...SHARED_PATHS, ...Object.values(AR_OF), '/zoho-partner-uae/']) {
      const c = hreflangCluster(p);
      expect(c.length).toBeGreaterThan(0);
      for (const a of c) expect(key(hreflangCluster(pathOf(a.href)))).toBe(key(c));
    }
  });

  it('UAE-only page has no .in alternate and defaults to .ae', () => {
    const c = hreflangCluster('/zoho-partner-uae/');
    expect(c.some((a) => a.hreflang === 'en-IN')).toBe(false);
    expect(c).toContainEqual({ hreflang: 'x-default', href: `${AE_ORIGIN}/zoho-partner-uae/` });
  });

  it('UAE e-invoicing guide defaults to .ae', () => {
    expect(hreflangCluster('/blogs/uae-e-invoicing-zoho-books-cfo-guide-2027/')).toContainEqual({ hreflang: 'x-default', href: `${AE_ORIGIN}/blogs/uae-e-invoicing-zoho-books-cfo-guide-2027/` });
  });

  it('pages on one site only get no hreflang', () => {
    expect(hreflangCluster('/zoho-partner-india/')).toEqual([]);
    expect(hreflangCluster('/careers/')).toEqual([]);
  });

  it('every hreflang value appears once per cluster', () => {
    for (const p of SHARED_PATHS) {
      const langs = hreflangCluster(p).map((a) => a.hreflang);
      expect(new Set(langs).size).toBe(langs.length);
    }
  });
});
