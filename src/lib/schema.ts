import { CLAIMS, SITE, abs } from './site';

/** JSON-LD builders. One shared Organization node referenced by @id from every other node (playbook section 5.4). */
export const ORG_ID = `${SITE.url}/#organization`;
export const SITE_ID = `${SITE.url}/#website`;
export const FOUNDER_ID = `${SITE.url}/about/#founder`;

/** Languages the site is published in. India: English only. Market variants may add more (SITE.languages). */
const LANGS: string[] = [...((SITE as unknown as { languages?: readonly string[] }).languages ?? ['en'])];

export function organizationNode() {
  const node: Record<string, unknown> = {
    '@type': ['Organization', 'ProfessionalService'],
    '@id': ORG_ID,
    name: SITE.name,
    /** Arabic spelling of the brand, for entity matching on Arabic queries (structured data only; visible copy keeps the Latin name). */
    alternateName: 'ستريتس بارتنرز',
    legalName: SITE.legalName,
    url: `${SITE.url}/`,
    logo: abs(SITE.logo),
    ...(SITE.email ? { email: SITE.email } : {}),
    ...(SITE.phone.tel ? { telephone: SITE.phone.tel } : {}),
    description: SITE.description,
    address: { '@type': 'PostalAddress', ...((SITE as { streetAddress?: string }).streetAddress ? { streetAddress: (SITE as { streetAddress?: string }).streetAddress } : {}), ...((SITE as { poBox?: string }).poBox ? { postOfficeBoxNumber: (SITE as { poBox?: string }).poBox } : {}), addressLocality: SITE.headOffice, addressRegion: SITE.region, addressCountry: SITE.countryCode },
    areaServed: SITE.countries.map((c) => ({ '@type': 'Country', name: c.name })),
    knowsAbout: ['Zoho CRM', 'Zoho Books', 'Zoho Inventory', 'Zoho Expense', 'Zoho People', 'Zoho Recruit', 'Zoho SalesIQ', 'Zoho One', 'Zoho Creator', 'Zoho Finance suite', 'Deluge scripting', 'Data migration'],
    memberOf: [
      { '@type': 'ProgramMembership', programName: 'Zoho Partner Program', hostingOrganization: { '@type': 'Organization', name: 'Zoho Corporation', url: 'https://www.zoho.com/' }, name: CLAIMS.c1 },
      { '@type': 'ProgramMembership', programName: 'Zoho Partner Program', hostingOrganization: { '@type': 'Organization', name: 'Zoho Corporation', url: 'https://www.zoho.com/' }, name: CLAIMS.c2 },
    ],
    contactPoint: [{ '@type': 'ContactPoint', contactType: 'customer service', ...(SITE.phone.tel ? { telephone: SITE.phone.tel } : {}), ...(SITE.email ? { email: SITE.email } : { url: SITE.whatsapp.url }), availableLanguage: ['en'] }],
    founder: { '@id': FOUNDER_ID },
  };
  if (SITE.sameAs.length) node.sameAs = SITE.sameAs;
  return node;
}

export function websiteNode() {
  return { '@type': 'WebSite', '@id': SITE_ID, url: `${SITE.url}/`, name: SITE.name, publisher: { '@id': ORG_ID }, inLanguage: LANGS.length === 1 ? LANGS[0] : LANGS };
}

export function breadcrumbNode(items: { name: string; url: string }[]) {
  return { '@type': 'BreadcrumbList', itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: it.url })) };
}

export function webPageNode(opts: { url: string; name: string; description: string; type?: string; datePublished?: Date; dateModified?: Date; lastReviewed?: Date; image?: string; lang?: string }) {
  const n: Record<string, unknown> = {
    '@type': opts.type ?? 'WebPage',
    '@id': `${opts.url}#webpage`,
    url: opts.url,
    name: opts.name,
    description: opts.description,
    inLanguage: opts.lang ?? 'en',
    isPartOf: { '@id': SITE_ID },
    about: { '@id': ORG_ID },
  };
  if (opts.datePublished) n.datePublished = opts.datePublished.toISOString().slice(0, 10);
  if (opts.dateModified) n.dateModified = opts.dateModified.toISOString().slice(0, 10);
  // Mirrors the visible "Last reviewed" line and organisational byline (components/ReviewLine.astro; handover v2 AEO-03).
  if (opts.lastReviewed) {
    n.lastReviewed = opts.lastReviewed.toISOString().slice(0, 10);
    n.reviewedBy = { '@id': ORG_ID };
  }
  if (opts.image) n.primaryImageOfPage = { '@type': 'ImageObject', url: opts.image };
  return n;
}

/** Hub pages (handover v2 section 5.3): the items the page lists visibly, in the same order. */
export function itemListNode(url: string, items: { name: string; url: string }[]) {
  if (!items.length) return null;
  return {
    '@type': 'ItemList',
    '@id': `${url}#itemlist`,
    numberOfItems: items.length,
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, url: it.url })),
  };
}

export function faqNode(faq: { q: string; a: string }[] | undefined) {
  if (!faq?.length) return null;
  return { '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };
}

export function serviceNode(opts: { url: string; name: string; description: string; serviceType: string }) {
  return {
    '@type': 'Service',
    '@id': `${opts.url}#service`,
    name: opts.name,
    description: opts.description,
    serviceType: opts.serviceType,
    provider: { '@id': ORG_ID },
    areaServed: SITE.countries.map((c) => ({ '@type': 'Country', name: c.name })),
    url: opts.url,
  };
}

/**
 * The named author of articles (task S1). Inline Person node: name, on-site profile (About > Leadership), LinkedIn.
 * Credential suffix is the locked form in SITE.credentials. The Organization stays the publisher.
 */
/** Person node for the founder named on About. Credentials match the locked line on that page. */
export function founderPersonNode() {
  return {
    '@type': 'Person',
    '@id': FOUNDER_ID,
    name: SITE.founderName,
    honorificPrefix: 'CA',
    honorificSuffix: SITE.credentials,
    url: `${SITE.url}/about/#founder`,
    jobTitle: 'Founder',
    worksFor: { '@id': ORG_ID },
    sameAs: SITE.founderProfiles.map((p) => p.url),
  };
}

export function articleNode(opts: { url: string; headline: string; description: string; datePublished: Date; dateModified: Date; image?: string; keywords?: string[] }) {
  const n: Record<string, unknown> = {
    '@type': 'BlogPosting',
    '@id': `${opts.url}#article`,
    headline: opts.headline.slice(0, 110),
    description: opts.description,
    inLanguage: 'en',
    datePublished: opts.datePublished.toISOString().slice(0, 10),
    dateModified: opts.dateModified.toISOString().slice(0, 10),
    mainEntityOfPage: { '@id': `${opts.url}#webpage` },
    author: founderPersonNode(),
    publisher: { '@id': ORG_ID },
  };
  if (opts.image) n.image = opts.image;
  if (opts.keywords?.length) n.keywords = opts.keywords.join(', ');
  return n;
}

export function graph(nodes: (Record<string, unknown> | null)[]): string {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes.filter(Boolean) });
}
