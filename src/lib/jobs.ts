/**
 * Open roles: the single source for the careers pages, the application form, the JobPosting schema and the Worker's
 * role check (worker/apply.ts imports JOB_SLUGS). Owner instruction 04 Nov 2026. To close a role, delete its entry.
 */
export interface Job {
  slug: string;
  title: string;
  /** Title tag text before " | Straits Partners" (60 characters in total at most). */
  seoTitle: string;
  /** Short line for cards and the page eyebrow. */
  summary: string;
  openings: number;
  type: 'Full-time' | 'Internship';
  /** schema.org employmentType */
  employmentType: 'FULL_TIME' | 'INTERN';
  experience: string;
  duration?: string;
  locations: ('Kolkata' | 'Coimbatore')[];
  /** Zoho app icon keys (src/lib/site.ts APP_ICONS) shown on the card and the page. */
  apps?: string[];
  /** Plain-text skills shown as chips. */
  tools: string[];
  answer: string;
  description: string;
  doing: string[];
  need: string[];
  plus?: string[];
  offer: string[];
  datePosted: string; // YYYY-MM-DD
  validThrough: string; // YYYY-MM-DD, at most 90 days after datePosted
}

const offerCommon = [
  'Structured training and mentorship from senior Zoho and finance practitioners',
  'Work reviewed by a second person before it reaches a client',
  'Exposure to clients in India, the UAE and the wider Gulf, and the USA',
];

export const JOBS: Job[] = [
  {
    slug: 'zoho-developer',
    seoTitle: 'Junior Zoho Developer job opening',
    title: 'Junior Zoho Developer',
    summary: 'Build and customise Zoho Books, Zoho ERP, Zoho CRM, Creator, Analytics and Desk for real client businesses.',
    openings: 2,
    type: 'Full-time',
    employmentType: 'FULL_TIME',
    experience: '0 to 2 years',
    locations: ['Kolkata', 'Coimbatore'],
    apps: ['zoho-books', 'zoho-crm', 'zoho-creator', 'zoho-analytics', 'zoho-desk'],
    tools: ['Zoho Books', 'Zoho ERP', 'Zoho CRM', 'Zoho Creator', 'Zoho Analytics', 'Zoho Desk', 'Deluge', 'REST APIs'],
    answer:
      'Straits Partners is hiring two Junior Zoho Developers in Kolkata or Coimbatore. You will configure and extend Zoho Books, Zoho ERP, Zoho CRM, Zoho Creator, Zoho Analytics and Zoho Desk for client businesses, write Deluge functions and connect Zoho to other systems through APIs. Freshers with a strong project and up to two years of experience are welcome.',
    description: 'Two Junior Zoho Developer roles in Kolkata or Coimbatore: Zoho Books, Zoho ERP, CRM, Creator, Analytics and Desk. Deluge and APIs. How to apply.',
    doing: [
      'Set up and customise Zoho Books and Zoho ERP: chart of accounts, taxes, templates, approval flows and custom modules',
      'Configure Zoho CRM pipelines, layouts, blueprints, workflow rules and assignment rules to the client process',
      'Build Zoho Creator apps: forms, reports, pages and Deluge scripts for processes the standard apps do not cover',
      'Create Zoho Analytics dashboards and reports that combine data from Books, CRM and Desk',
      'Configure Zoho Desk help desks: departments, SLAs, ticket rules and the customer portal',
      'Write Deluge custom functions and schedules, and integrate Zoho with other systems through REST APIs and webhooks',
      'Test your work, document it clearly and support clients after go-live',
    ],
    need: [
      'A degree in computer science, IT, commerce or a related field',
      'Up to two years of hands-on work with any Zoho application, or a strong academic or personal Zoho project',
      'Basic programming in Deluge, JavaScript or Python, and a working understanding of REST APIs and JSON',
      'Clear written and spoken English and the habit of documenting what you build',
    ],
    plus: [
      'Zoho certification (CRM, Creator or Books)',
      'Accounting basics: invoices, GST, ledgers, so that finance requirements make sense to you',
      'SQL for Zoho Analytics queries',
    ],
    offer: [...offerCommon, 'A clear path from junior to Zoho consultant as you take on client projects'],
    datePosted: '2026-11-04',
    validThrough: '2027-02-01',
  },
  {
    slug: 'accounts-assistant',
    seoTitle: 'Accounts Assistant job, Kolkata',
    title: 'Accounts Assistant',
    summary: 'Own client bookkeeping, GST and TDS filings and monthly compliances, working in Zoho Books and Tally.',
    openings: 1,
    type: 'Full-time',
    employmentType: 'FULL_TIME',
    experience: 'At least 1 year',
    locations: ['Kolkata', 'Coimbatore'],
    apps: ['zoho-books'],
    tools: ['Zoho Books', 'Tally', 'GST', 'TDS', 'Bank reconciliation', 'MS Excel'],
    answer:
      'Straits Partners is hiring an Accounts Assistant in Kolkata or Coimbatore with at least one year of experience. You will handle client accounts end to end: bookkeeping, bank reconciliations, GST and TDS filings and the other monthly compliances. Hands-on experience with Zoho Books and Tally is highly preferred.',
    description: 'Accounts Assistant in Kolkata or Coimbatore, at least one year of experience: client bookkeeping, GST, TDS and monthly compliances. Zoho Books and Tally.',
    doing: [
      'Maintain books of account for a portfolio of client companies in Zoho Books and Tally',
      'Record sales, purchases, expenses and journals, and reconcile bank, receivable and payable balances every month',
      'Prepare and file GST returns, reconcile input tax credit with the GST portal and track mismatches',
      'Compute TDS, make the deposits and prepare the quarterly TDS returns',
      'Track the monthly compliance calendar for each client, including payroll-linked filings where they apply',
      'Prepare month-end schedules and support the team on audits and client queries',
    ],
    need: [
      'B.Com, M.Com or an equivalent qualification',
      'At least one year of hands-on accounting and compliance work, in a practice or in industry',
      'Working knowledge of GST and TDS returns and the related portals',
      'Accuracy, ownership of deadlines and clear communication with clients',
    ],
    plus: ['Zoho Books and Tally experience (highly preferred)', 'CA or CMA Intermediate', 'Comfort with Excel lookups and pivot tables'],
    offer: [...offerCommon, 'Training on Zoho Books and on the automation we build for our accounting clients'],
    datePosted: '2026-11-04',
    validThrough: '2027-02-01',
  },
  {
    slug: 'accounts-intern',
    seoTitle: 'Accounts and tax internship opening',
    title: 'Accounts and Tax Intern',
    summary: 'A six to twelve month internship in bookkeeping, GST, TDS and Zoho Books for qualified commerce graduates.',
    openings: 1,
    type: 'Internship',
    employmentType: 'INTERN',
    experience: 'Qualified commerce graduates',
    duration: '6 to 12 months',
    locations: ['Kolkata', 'Coimbatore'],
    apps: ['zoho-books'],
    tools: ['Zoho Books', 'Tally', 'GST', 'TDS', 'MS Excel'],
    answer:
      'Straits Partners offers internships of six months to one year in Kolkata or Coimbatore for qualified commerce graduates. Interns work alongside our accounts team on client bookkeeping, GST and TDS compliance and Zoho Books implementations, with a named mentor and a defined learning plan for the period.',
    description: 'Accounts and tax internship, 6 to 12 months, in Kolkata or Coimbatore: bookkeeping, GST, TDS and Zoho Books with a named mentor. How to apply.',
    doing: [
      'Record transactions and reconcile accounts for client companies under supervision',
      'Prepare working papers for GST and TDS returns',
      'Help set up and migrate clients onto Zoho Books',
      'Prepare month-end schedules and compliance trackers',
    ],
    need: [
      'A completed B.Com, M.Com, BBA or equivalent degree, or CA or CMA Intermediate qualified',
      'Sound basics of accounting, GST and TDS',
      'Availability for six months to one year, on site in Kolkata or Coimbatore',
    ],
    plus: ['Exposure to Zoho Books or Tally', 'Articleship or prior internship experience'],
    offer: ['A named mentor and a learning plan for your internship period', 'Hands-on work on live client files, reviewed before release', 'A certificate on completion; strong interns are considered for full-time roles'],
    datePosted: '2026-11-04',
    validThrough: '2027-02-01',
  },
];

export const JOB_SLUGS = JOBS.map((j) => j.slug);
export const JOB_TITLE: Record<string, string> = Object.fromEntries(JOBS.map((j) => [j.slug, j.title]));
export const JOB_LOCATIONS = ['Kolkata', 'Coimbatore'] as const;

/** Region of each hiring location, for the JobPosting schema. */
const REGION: Record<string, string> = { Kolkata: 'West Bengal', Coimbatore: 'Tamil Nadu' };

/** schema.org JobPosting (Google job search). No salary is published (site rule: no price figures). */
export function jobPostingNode(j: Job, url: string, orgId: string) {
  const list = (h: string, items?: string[]) => (items?.length ? `<p><strong>${h}</strong></p><ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>` : '');
  return {
    '@type': 'JobPosting',
    '@id': `${url}#job`,
    title: j.title,
    description: `<p>${j.answer}</p>${list('What you will do', j.doing)}${list('What we are looking for', j.need)}${list('Good to have', j.plus)}`,
    datePosted: j.datePosted,
    validThrough: `${j.validThrough}T23:59:59+05:30`,
    employmentType: j.employmentType,
    hiringOrganization: { '@id': orgId },
    totalJobOpenings: j.openings,
    directApply: true,
    url,
    jobLocation: j.locations.map((l) => ({ '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: l, addressRegion: REGION[l], addressCountry: 'IN' } })),
  };
}
