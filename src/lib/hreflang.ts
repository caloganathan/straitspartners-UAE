/**
 * Cross-domain hreflang for the Straits Partners sites. KEEP THIS FILE IDENTICAL in both repos:
 *   caloganathan/straitspartners-v3  (straitspartners.in, English, India and global)
 *   caloganathan/straitspartners-UAE (straitspartners.ae, English + Arabic, UAE and the Gulf)
 *
 * Why: most English pages exist on both domains with near-identical text. Without hreflang, Google treats them as
 * duplicates and usually shows the older .in page, even to searchers in the Gulf. With one reciprocal cluster per page,
 * Gulf searchers get the .ae page, Arabic searchers get the /ar/ page, and everyone else gets .in (x-default).
 *
 * Rules:
 *  - A page gets a cluster only if it has at least one alternate on the other domain or in the other language.
 *  - Both sites must emit exactly the same cluster for a page (Google ignores non-reciprocal hreflang).
 *  - When a shared page is added to or removed from either site, update SHARED_PATHS here in BOTH repos.
 *    scripts/validate-dist.mjs fails the build if a SHARED_PATHS entry is not built on this site.
 */
export const IN_ORIGIN = 'https://straitspartners.in';
export const AE_ORIGIN = 'https://straitspartners.ae';

/** English paths published on BOTH straitspartners.in and straitspartners.ae (checked against both live sitemaps, 20 Dec 2026). */
export const SHARED_PATHS: readonly string[] = [
  '/',
  '/about/',
  '/blogs/',
  '/blogs/claude-chatgpt-zoho-books-crm-controls/',
  '/blogs/customized-zoho-books-for-superior-financial-management/',
  '/blogs/how-ai-empowers-hr-to-find-the-perfect-match/',
  '/blogs/how-to-add-live-chat-to-your-website/',
  '/blogs/how-to-skyrocket-early-customer-acquisition-and-retention-with-zoho-crm-a-demo-guide/',
  '/blogs/one-business-one-platform-experience-the-power-of-zoho/',
  '/blogs/spreadsheets-to-zoho-crm-import-guide/',
  '/blogs/the-benefits-of-integrating-zoho-crm-with-zoho-books/',
  '/blogs/uae-e-invoicing-zoho-books-cfo-guide-2027/',
  '/blogs/unlock-your-accounting-kingdom-with-zoho-books/',
  '/blogs/why-saas-integration-is-the-future-of-business-operations/',
  '/blogs/zoho-analytics-board-investor-mis-cfo/',
  '/blogs/zoho-billing-ai-anomaly-forecasting-api-only-roles/',
  '/blogs/zoho-creator-updates-portals-connectors-deluge/',
  '/blogs/zoho-crm-approvals-vibe-tls-deadline/',
  '/blogs/zoho-crm-for-founders-pipeline-investors-trust/',
  '/blogs/zoho-desk-blended-agents-automation-studio/',
  '/blogs/zoho-one-for-founders-directors-india-uae-singapore/',
  '/blogs/zoho-one-updates-to-switch-on-november-2026/',
  '/contact/',
  '/editorial-policy/',
  '/free-n8n-workflows/',
  '/privacy-policy/',
  '/requirement-finder/',
  '/services/',
  '/services/consulting-implementation/',
  '/services/data-migration/',
  '/services/training-support/',
  '/services/web-design-marketing/',
  '/services/zoho-development/',
  '/zoho-ai/',
  '/zoho-products/',
  '/zoho-products/zoho-books/',
  '/zoho-products/zoho-creator/',
  '/zoho-products/zoho-crm/',
  '/zoho-products/zoho-expense/',
  '/zoho-products/zoho-inventory/',
  '/zoho-products/zoho-one/',
  '/zoho-products/zoho-people/',
  '/zoho-products/zoho-recruit/',
  '/zoho-products/zoho-salesiq/',
];

/** English pages that exist only on straitspartners.ae (no .in twin) but have an Arabic version. */
const AE_ONLY_PATHS: readonly string[] = ['/zoho-partner-uae/'];

/** English path -> Arabic path on straitspartners.ae. Must match AR_PAIRS in the UAE repo's src/lib/site.ts. */
export const AR_OF: Readonly<Record<string, string>> = {
  '/': '/ar/',
  '/services/': '/ar/services/',
  '/zoho-partner-uae/': '/ar/zoho-partner-uae/',
  '/about/': '/ar/about/',
  '/contact/': '/ar/contact/',
};

/** Shared pages whose x-default is the .ae page because the topic is UAE-specific. */
const AE_DEFAULT_PATHS: readonly string[] = ['/blogs/uae-e-invoicing-zoho-books-cfo-guide-2027/'];

/** English-language Gulf markets served by straitspartners.ae (marketsText: "the UAE and the wider Gulf"). */
const GULF_EN = ['en-AE', 'en-SA', 'en-QA', 'en-KW', 'en-BH', 'en-OM'] as const;

const EN_OF: Record<string, string> = Object.fromEntries(Object.entries(AR_OF).map(([en, ar]) => [ar, en]));

export interface Alternate {
  hreflang: string;
  href: string;
}

/**
 * The hreflang cluster for a page path (with trailing slash). The path may be the English or the Arabic one.
 * Returns [] when the page has no alternate anywhere. The result is the same whichever member of the cluster asks.
 */
export function hreflangCluster(path: string): Alternate[] {
  const en = EN_OF[path] ?? path;
  const shared = SHARED_PATHS.includes(en);
  const onAe = shared || AE_ONLY_PATHS.includes(en);
  const ar = AR_OF[en];
  if (!shared && !ar) return [];
  if (!onAe) return [];
  const out: Alternate[] = [];
  if (shared) out.push({ hreflang: 'en-IN', href: IN_ORIGIN + en });
  for (const code of GULF_EN) out.push({ hreflang: code, href: AE_ORIGIN + en });
  if (ar) out.push({ hreflang: 'ar', href: AE_ORIGIN + ar });
  const xDefault = shared && !AE_DEFAULT_PATHS.includes(en) ? IN_ORIGIN + en : AE_ORIGIN + en;
  out.push({ hreflang: 'x-default', href: xDefault });
  return out;
}

/** Market pages that are twins of each other across the two sites. */
const MARKET_PAIR_AE: Readonly<Record<string, string>> = { '/zoho-partner-india/': '/zoho-partner-uae/' };

/**
 * Where the header "UAE" button on straitspartners.in sends a visitor: the same page on straitspartners.ae when it is
 * published there (SHARED_PATHS), the UAE market page for the India market page, otherwise the .ae home page.
 */
export function aeUrlFor(path: string): string {
  if (SHARED_PATHS.includes(path)) return AE_ORIGIN + path;
  return AE_ORIGIN + (MARKET_PAIR_AE[path] ?? '/');
}
