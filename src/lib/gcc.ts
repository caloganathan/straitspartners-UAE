import { SITE } from '@/lib/site';

/** The starter GCC stack (owner brief, 15 Oct 2026). App facts are sourced in src/content/services/gcc-tech-stack.md and the GCC article. Top layer first. */
export const GCC_LAYERS = [
  { name: 'Insight and MIS', job: 'Board and parent reporting', apps: [{ id: 'zoho-analytics', name: 'Zoho Analytics' }, { id: 'zia', name: 'Zia' }] },
  { name: 'Run the centre', job: 'Stakeholders, service, delivery', apps: [{ id: 'zoho-crm', name: 'Zoho CRM' }, { id: 'zoho-desk', name: 'Zoho Desk' }, { id: 'zoho-projects', name: 'Zoho Projects' }] },
  { name: 'Finance and people', job: 'Books, HR and statutory payroll', apps: [{ id: 'zoho-books', name: 'Zoho Books' }, { id: 'zoho-people', name: 'Zoho People' }, { id: 'zoho-payroll', name: 'Zoho Payroll' }] },
  { name: 'Workplace', job: 'Mail, chat, meetings, files', apps: [{ id: 'zoho-workplace', name: 'Zoho Workplace' }] },
] as const;

export const GCC_COMPARE: [string, string, string][] = [
  ['Vendors to contract and renew', 'One per function', 'Two: Zoho and Straits Partners'],
  ['Sign-ins for your staff', 'One per tool', 'One Zoho sign-in'],
  ['Integrations to maintain', 'Point to point, across vendors', 'Within one platform, set up by us'],
  ['Monthly MIS', 'Exports stitched in spreadsheets', 'Zoho Analytics, with Ask Zia in plain English'],
  ['When something breaks', 'Split across vendors', 'One partner owns the fix'],
];

export const GCC_PHASES = [
  { step: 'Move 1 · Start', title: 'Open for business', text: 'Email and collaboration, books of account, HR records and statutory payroll from the first hire.', apps: ['zoho-workplace', 'zoho-books', 'zoho-people', 'zoho-payroll'] },
  { step: 'Move 2 · Operate', title: 'Run delivery', text: 'Track work for the parent, manage internal service requests and keep every stakeholder in one place.', apps: ['zoho-projects', 'zoho-desk', 'zoho-crm'] },
  { step: 'Move 3 · Scale', title: 'Report and automate', text: 'One MIS across the stack, questions answered by Zia, and custom apps as headcount grows.', apps: ['zoho-analytics', 'zia', 'zoho-creator'] },
] as const;

export const GCC_MAIL = `mailto:${SITE.email}?subject=${encodeURIComponent('GCC in India: quick connect')}`;
