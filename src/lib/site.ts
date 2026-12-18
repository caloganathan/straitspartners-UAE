/**
 * straitspartners.ae (UAE market variant): single source for every company fact on the UAE site.
 * Overlay of src/lib/site.ts (markets/ae/files). Shared exports keep the same names so shared components work unchanged.
 *
 * UAE contact details supplied by the owner on 15 Dec 2026:
 *   - Address: C/O Kothai Consulting FZCO, Office 208, PO Box 29583, Rawdat Al Wasl Building, Business Bay, Sheikh Zayed Road, Dubai, UAE.
 *     Shown as a correspondence address ("c/o"). It is NOT described as a Straits Partners office or licence.
 *   - WhatsApp: +971 52 150 6786. Given as a WhatsApp number only, so no "Call" link is offered (phone.tel is empty).
 *   - Email: given for the contact form only. It is never written into any page, link or schema: enquiries are delivered to it by
 *     the Worker (MAIL_TO in wrangler.jsonc). SITE.email stays empty so no template can print it.
 * Still on India values, to confirm: bookingUrl (meet.straitspartners.co), social profiles, legalName on UAE contracts.
 */
export const SITE = {
  name: 'Straits Partners',
  legalName: 'Straits Partners LLP',
  url: 'https://straitspartners.ae',
  /** Languages published on this site (hreflang, JSON-LD inLanguage). */
  languages: ['en', 'ar'],
  ogLocale: 'en_AE',
  tagline: 'Zoho + AI solutions',
  /** Owner-approved positioning. 16 Oct 2026: the Zoho Finance Premium Partner status is stated without a regional qualifier (owner confirmation: the claim is global). "First and only" is NOT used until Zoho confirms it in writing (REVIEW B12). */
  positioning: 'Zoho Authorised Partner and Zoho Finance Premium Partner',
  description:
    'Straits Partners delivers Zoho + AI solutions in the UAE: consulting, implementation, Zia and automation, data migration, development and support. Zoho Authorised Partner and Zoho Finance Premium Partner.',
  email: '',
  /** WhatsApp-only number: `display` is shown with a WhatsApp label, `tel` is empty on purpose (no call link). */
  phone: { display: '+971 52 150 6786', tel: '' },
  /** WhatsApp on the same number (owner instruction, 14 Oct 2026). */
  whatsapp: { number: '971521506786', url: 'https://wa.me/971521506786' },
  /** Online booking page (existing; kept from the previous site). */
  bookingUrl: 'https://meet.straitspartners.co',
  headOffice: 'Dubai',
  /** Correspondence address in Dubai (c/o Kothai Consulting FZCO), lines for display. */
  addressLines: ['C/O Kothai Consulting FZCO', 'Office 208, Rawdat Al Wasl Building', 'Business Bay, Sheikh Zayed Road', 'PO Box 29583, Dubai', 'United Arab Emirates'],
  streetAddress: 'C/O Kothai Consulting FZCO, Office 208, Rawdat Al Wasl Building, Business Bay, Sheikh Zayed Road',
  poBox: '29583',
  /** Owner instruction 16 Oct 2026: Straits Partners LLP has its own offices in Jakarta and Tokyo as well. */
  offices: ['Coimbatore', 'Pune', 'Kolkata', 'Jakarta', 'Tokyo'],
  /** Indian offices, for India-specific pages (careers, on-site training, the India market page). */
  officesIndia: ['Coimbatore', 'Pune', 'Kolkata'],
  /** UAE site: the market served is the UAE and the wider Gulf. The firm's offices (India, Jakarta, Tokyo) are stated as they are; no UAE office is claimed until the owner supplies one. */
  marketsText: 'the UAE and the wider Gulf',
  region: 'Dubai',
  countryCode: 'AE',
  /** Named countries for schema areaServed. The wider Gulf is stated in marketsText. */
  countries: [{ name: 'United Arab Emirates', code: 'AE' }],
  logo: '/brand/straits-mark.png',
  /** Official social profiles (from the company's previous website; owner instruction 14 Oct 2026 to link them all). */
  social: [
    { name: 'LinkedIn', url: 'https://www.linkedin.com/company/straitspartners/', icon: 'linkedin' },
    { name: 'Instagram', url: 'https://www.instagram.com/zoho_sp/', icon: 'instagram' },
    { name: 'Facebook', url: 'https://www.facebook.com/straitspartners/', icon: 'facebook' },
    { name: 'X', url: 'https://x.com/Straitspartners/', icon: 'x' },
  ],
  sameAs: ['https://www.linkedin.com/company/straitspartners/', 'https://www.instagram.com/zoho_sp/', 'https://www.facebook.com/straitspartners/', 'https://x.com/Straitspartners/'],
  /** Founder's own profiles, linked from About. URLs as supplied by the owner, Dec 2026. */
  founderLinkedIn: 'https://www.linkedin.com/in/caloganathan',
  founderProfiles: [
    { name: 'X', url: 'https://x.com/aloganathan' },
    { name: 'YouTube', url: 'https://www.youtube.com/@caloganathan' },
    { name: 'LinkedIn', url: 'https://www.linkedin.com/in/caloganathan' },
    { name: 'Website', url: 'https://www.caloganathan.com' },
  ],
  /** Clause required by Zoho's partner branding guidelines (Nov 2024), as recorded in the playbook reference project. */
  trademark: 'The Zoho logo is a registered trademark of Zoho Corporation. Straits Partners is an independent Zoho partner.',
  founderName: 'Loganathan Anandan',
  /** Locked credential line (organisation rule). Middle dots, exactly this form; scripts/validate-content.mjs fails on any other. */
  credentialLine: 'CA Loganathan Anandan, FCA · CISA · CDPSE · CFE',
  credentials: 'FCA · CISA · CDPSE · CFE',
} as const;

/**
 * Official Zoho partner badges supplied by the owner (14 Oct 2026). Shown unaltered on white plates, never larger than
 * the Straits Partners logo, never translated and never beside Zoho app icons (Zoho partner branding guidelines).
 */
export const PARTNER_BADGES = [
  { name: 'Zoho Authorized Partner', src: '/brand/partners/zoho-authorized-partner.webp', w: 517, h: 144 },
  { name: 'Zoho Finance Premium Partner', src: '/brand/partners/zoho-finance-premium-partner.webp', w: 470, h: 74 },
  { name: 'Zoho Creator Registered Partner', src: '/brand/partners/zoho-creator-registered-partner.webp', w: 521, h: 144 },
] as const;

/** Official Zoho product icons, unaltered 128 px PNGs from Zoho's branding kit (product-icons.zip, zoho.com/branding-kit.html, downloaded 14 Oct 2026). */
export const APP_ICONS: Record<string, string> = {
  'zoho-crm': '/brand/apps/crm.png',
  'zoho-books': '/brand/apps/books.png',
  'zoho-inventory': '/brand/apps/inventory.png',
  'zoho-expense': '/brand/apps/expense.png',
  'zoho-people': '/brand/apps/people.png',
  'zoho-recruit': '/brand/apps/recruit.png',
  'zoho-salesiq': '/brand/apps/salesiq.png',
  'zoho-creator': '/brand/apps/creator.png',
  'zoho-one': '/brand/apps/zoho-one.png',
  zia: '/brand/apps/zia.png',
  'zoho-analytics': '/brand/apps/analytics.png',
  'zoho-desk': '/brand/apps/desk.png',
  'zoho-workplace': '/brand/apps/workplace.png',
  'zoho-projects': '/brand/apps/projects.png',
  'zoho-payroll': '/brand/apps/payroll.png',
};

export const abs = (path: string) => new URL(path, SITE.url).toString();

export interface NavItem {
  label: string;
  href: string;
  children?: { label: string; href: string; text?: string }[];
}

export const NAV: NavItem[] = [
  {
    label: 'Services',
    href: '/services/',
    children: [
      { label: 'Consulting and implementation', href: '/services/consulting-implementation/', text: 'Plan and set up Zoho around your process' },
      { label: 'Data migration', href: '/services/data-migration/', text: 'Move your data in, checked and reconciled' },
      { label: 'Training and support', href: '/services/training-support/', text: 'Role-based training and ongoing help' },
      { label: 'Zoho development', href: '/services/zoho-development/', text: 'Deluge, APIs, integrations and apps' },
      { label: 'Web, design and marketing', href: '/services/web-design-marketing/', text: 'Websites connected to your CRM' },
      { label: 'All services', href: '/services/' },
    ],
  },
  {
    label: 'Zoho products',
    href: '/zoho-products/',
    children: [
      { label: 'Zoho CRM', href: '/zoho-products/zoho-crm/' },
      { label: 'Zoho Books', href: '/zoho-products/zoho-books/' },
      { label: 'Zoho Inventory', href: '/zoho-products/zoho-inventory/' },
      { label: 'Zoho People', href: '/zoho-products/zoho-people/' },
      { label: 'Zoho One', href: '/zoho-products/zoho-one/' },
      { label: 'All Zoho products', href: '/zoho-products/' },
    ],
  },
  { label: 'Zoho + AI', href: '/zoho-ai/' },
  { label: 'Zoho in the UAE', href: '/zoho-partner-uae/' },
  { label: 'Insights', href: '/blogs/' },
  { label: 'About', href: '/about/' },
];

/**
 * English page <-> Arabic page pairs. Only these pages exist in Arabic (key areas); every other page is English only.
 * Used for the language switch in the header and for hreflang.
 */
export const AR_PAIRS: Record<string, string> = {
  '/': '/ar/',
  '/services/': '/ar/services/',
  '/zoho-partner-uae/': '/ar/zoho-partner-uae/',
  '/about/': '/ar/about/',
  '/contact/': '/ar/contact/',
};
const EN_PAIRS = Object.fromEntries(Object.entries(AR_PAIRS).map(([en, ar]) => [ar, en]));
/** hreflang links for a page that exists in both languages, else none. */
export function alternatesFor(path: string): { hreflang: string; href: string }[] {
  const en = AR_PAIRS[path] ? path : EN_PAIRS[path];
  if (!en) return [];
  return [
    { hreflang: 'en', href: abs(en) },
    { hreflang: 'ar', href: abs(AR_PAIRS[en]) },
    { hreflang: 'x-default', href: abs(en) },
  ];
}
/** The other-language path for the language switch, or the other language's home when the page has no pair. */
export const otherLanguagePath = (path: string) => AR_PAIRS[path] ?? EN_PAIRS[path] ?? (path.startsWith('/ar/') ? '/' : '/ar/');

/**
 * Partner claims (owner brief, 16 Oct 2026). Prose uses house-style "Authorised"; badge alt text stays exact to Zoho's badge.
 * C3 ships only after written evidence: set PUBLIC_CLAIM_C3=true at build time once confirmed (it also needs the
 * "leading" exception in scripts/banned-terms.mjs and scripts/validate-content.mjs).
 */
export const CLAIMS = {
  c1: 'Zoho Authorised Partner',
  c2: 'Zoho Finance Premium Partner',
  c3: 'Leading Zoho Partner in India, Indonesia and Japan',
  c3Enabled: import.meta.env.PUBLIC_CLAIM_C3 === 'true',
} as const;

/** The requirement finder: the main call to action across the site. */
export const FINDER = { href: '/requirement-finder/', label: 'Find your Zoho fit' } as const;
