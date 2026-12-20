import { SITE, abs } from './site';
import { breadcrumbNode, faqNode, graph, itemListNode, organizationNode, webPageNode, websiteNode } from './schema';
import LASTMOD from '@/data/lastmod.json';

const lm = LASTMOD as Record<string, string>;

/**
 * Last content change of a core page, from git (scripts/build-lastmod.mjs), the same date the sitemap uses.
 * Used as WebPage.dateModified when a page does not pass its own (handover v2, SP-06).
 */
export function contentDate(path: string): Date | undefined {
  const day = lm[path] ?? (path.startsWith('/careers/') && path !== '/careers/' ? lm['/careers/*'] : undefined);
  return day ? new Date(`${day}T00:00:00Z`) : undefined;
}

interface Opts {
  path: string;
  title: string;
  description: string;
  crumbs: { name: string; path: string }[];
  faq?: { q: string; a: string }[];
  extra?: (Record<string, unknown> | null)[];
  type?: string;
  datePublished?: Date;
  dateModified?: Date;
  /** Date shown in the visible "Last reviewed" line (AEO-03). */
  lastReviewed?: Date;
  /** Hub pages: the visible list of items, emitted as ItemList (section 5.3). */
  itemList?: { name: string; path: string }[];
  image?: string;
  /** Language of the page (default en). */
  lang?: string;
}

/** The JSON-LD graph for a page: Organization, WebSite, WebPage, BreadcrumbList, optional FAQPage and extras. */
export function pageGraph(o: Opts): string {
  const url = abs(o.path);
  return graph([
    organizationNode(),
    websiteNode(),
    webPageNode({ url, name: o.title, description: o.description, type: o.type, datePublished: o.datePublished, dateModified: o.dateModified ?? contentDate(o.path), lastReviewed: o.lastReviewed, image: o.image, lang: o.lang }),
    o.path === '/' ? null : breadcrumbNode([o.lang === 'ar' ? { name: 'الرئيسية', url: abs('/ar/') } : { name: 'Home', url: abs('/') }, ...o.crumbs.map((c) => ({ name: c.name, url: abs(c.path) }))]),
    o.itemList ? itemListNode(url, o.itemList.map((it) => ({ name: it.name, url: abs(it.path) }))) : null,
    faqNode(o.faq),
    ...(o.extra ?? []),
  ]);
}

/** DD MMM YYYY, e.g. 04 Nov 2026 (handover v2 date convention for the "Last reviewed" line). */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const fmtShortDate = (d: Date) => `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
export const fmtDate = (d: Date) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
export const isoDate = (d: Date) => d.toISOString().slice(0, 10);
export { SITE };
