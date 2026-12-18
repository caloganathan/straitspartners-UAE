import type { Env } from './env';

/** Result of a delivery attempt. `retry` = try again later. */
export type Delivery = { ok: true } | { ok: false; retry: boolean; error: string };

interface Token {
  token: string;
  exp: number;
}

async function accessToken(env: Env, force = false): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const cacheKey = 'zoho_access_crm';
  if (!force) {
    const row = await env.DB.prepare('SELECT v, exp FROM kv WHERE k = ?1').bind(cacheKey).first<{ v: string; exp: number }>();
    if (row && row.exp - 120 > now) return (JSON.parse(row.v) as Token).token;
  }
  const url = `${env.ZOHO_ACCOUNTS_URL}/oauth/v2/token`;
  const body = new URLSearchParams({ refresh_token: env.ZOHO_REFRESH_TOKEN, client_id: env.ZOHO_CLIENT_ID, client_secret: env.ZOHO_CLIENT_SECRET, grant_type: 'refresh_token' });
  const res = await fetch(url, { method: 'POST', body });
  const data = (await res.json()) as { access_token?: string; expires_in?: number; error?: string };
  if (!data.access_token) throw new Error(`zoho token: ${data.error ?? res.status}`);
  const exp = now + (data.expires_in ?? 3600);
  await env.DB.prepare('INSERT INTO kv (k, v, exp) VALUES (?1, ?2, ?3) ON CONFLICT(k) DO UPDATE SET v = ?2, exp = ?3')
    .bind(cacheKey, JSON.stringify({ token: data.access_token, exp }), exp)
    .run();
  return data.access_token;
}

export async function zohoFetch(env: Env, url: string, init: RequestInit): Promise<Response> {
  let token = await accessToken(env);
  const call = (t: string) => fetch(url, { ...init, headers: { ...(init.headers as Record<string, string>), Authorization: `Zoho-oauthtoken ${t}` } });
  let res = await call(token);
  if (res.status === 401) {
    token = await accessToken(env, true);
    res = await call(token);
  }
  return res;
}

export const escHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Emails a summary of each enquiry to the company inbox through the Zoho Mail API (docs/ZOHO-SETUP.md, section 4).
 * Runs alongside the CRM write, so an enquiry still reaches a person when the CRM is down. Skipped when not configured.
 */
export async function sendLeadEmail(env: Env, l: LeadInput): Promise<Delivery> {
  if (!env.ZOHO_MAIL_ACCOUNT_ID) return { ok: false, retry: false, error: 'mail not configured' };
  const to = env.MAIL_TO || 'connect@straitspartners.co';
  const from = env.MAIL_FROM || to;
  const service = SERVICE_LABEL[l.service] ?? '';
  const rows: [string, string][] = [
    ['Name', l.name],
    ['Company', l.company],
    ['Email', l.email],
    ['Phone / WhatsApp', l.phone || '-'],
    ['Country', l.country || '-'],
    ['Company size', l.companySize || '-'],
    ['Zoho products', l.products || '-'],
    ['Current system', l.currentSystem || '-'],
    ['Timeline', l.timeline || '-'],
    ['Budget', l.budget || '-'],
    ['Service', service || '-'],
    ['Form', l.source],
    ...sourceRows(l),
    ['Consent recorded', l.consentAt],
  ];
  const content = `<p>New enquiry from the website.</p><table cellpadding="6" style="border-collapse:collapse">${rows
    .map(([k, v]) => `<tr><td style="border:1px solid #ddd"><strong>${escHtml(k)}</strong></td><td style="border:1px solid #ddd">${escHtml(v)}</td></tr>`)
    .join('')}</table><p><strong>Message</strong></p><pre style="white-space:pre-wrap;font-family:inherit">${escHtml(l.message || '-')}</pre>`;
  return sendMail(env, { to, from, subject: `Website enquiry: ${l.company.slice(0, 80)} (${l.source})`, html: content });
}

/** Sends one HTML email through the Zoho Mail API from the configured mailbox. */
export async function sendMail(env: Env, m: { to: string; from?: string; subject: string; html: string }): Promise<Delivery> {
  if (!env.ZOHO_MAIL_ACCOUNT_ID) return { ok: false, retry: false, error: 'mail not configured' };
  const from = m.from || env.MAIL_FROM || env.MAIL_TO || 'connect@straitspartners.co';
  try {
    const base = env.ZOHO_MAIL_API_URL || 'https://mail.zoho.in';
    const res = await zohoFetch(env, `${base}/api/accounts/${encodeURIComponent(env.ZOHO_MAIL_ACCOUNT_ID)}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ fromAddress: from, toAddress: m.to, subject: m.subject, content: m.html, mailFormat: 'html' }),
    });
    const data = (await res.json().catch(() => ({}))) as { status?: { code?: number; description?: string } };
    if (res.ok && (data.status?.code === undefined || data.status.code === 200)) return { ok: true };
    return { ok: false, retry: true, error: `mail ${res.status} ${data.status?.description ?? ''}`.trim().slice(0, 160) };
  } catch (e) {
    return { ok: false, retry: true, error: `mail exception ${(e as Error).message}`.slice(0, 200) };
  }
}

export interface LeadInput {
  name: string;
  company: string;
  email: string;
  phone: string;
  service: string;
  message: string;
  page: string;
  utm: Record<string, string>;
  source: string;
  consentAt: string; // ISO timestamp set by the Worker
  /** Human-readable qualifying answers. Empty when the form did not ask (requirement finder). */
  country?: string;
  companySize?: string;
  products?: string;
  currentSystem?: string;
  timeline?: string;
  budget?: string;
}

/** Landing page, referrer and campaign parameters, split out so the inbox can see where the enquiry started. */
export function sourceRows(l: LeadInput): [string, string][] {
  const utm = { ...l.utm };
  const landing = utm.landing || l.page || '-';
  const referrer = utm.referrer || '-';
  delete utm.landing;
  delete utm.referrer;
  const campaign = Object.entries(utm)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}=${v}`)
    .join(', ');
  return [
    ['Landing page', landing],
    ['Referrer', referrer],
    ['UTM', campaign || '-'],
    ['Submitted from', l.page || '-'],
  ];
}

export const SERVICE_LABEL: Record<string, string> = {
  'gcc-tech-stack': 'GCC tech stack',
  'consulting-implementation': 'Consulting and implementation',
  'data-migration': 'Data migration',
  'training-support': 'Training and support',
  'zoho-development': 'Zoho development',
  'web-design-marketing': 'Web, design and digital marketing',
  other: 'Something else',
};
export const SERVICES = Object.keys(SERVICE_LABEL);

/** Builds the CRM record. Extra detail goes into Description unless the custom fields exist (ZOHO_CUSTOM_FIELDS=true). */
export function buildLead(env: Env, l: LeadInput): Record<string, unknown> {
  const parts = l.name.trim().split(/\s+/);
  const last = parts.length > 1 ? parts.slice(1).join(' ') : parts[0];
  const first = parts.length > 1 ? parts[0] : '';
  const service = SERVICE_LABEL[l.service] ?? '';
  const lines = [
    l.message ? `Message:\n${l.message}` : '',
    service ? `Service interest: ${service}` : '',
    l.country ? `Country: ${l.country}` : '',
    l.companySize ? `Company size: ${l.companySize}` : '',
    l.products ? `Zoho products: ${l.products}` : '',
    l.currentSystem ? `Current system: ${l.currentSystem}` : '',
    l.timeline ? `Timeline: ${l.timeline}` : '',
    l.budget ? `Budget: ${l.budget}` : '',
    `Via: ${l.source}`,
    ...sourceRows(l).map(([k, v]) => `${k}: ${v}`),
    `Consent recorded: ${l.consentAt}`,
  ].filter(Boolean);
  const rec: Record<string, unknown> = {
    Last_Name: last.slice(0, 80),
    First_Name: first.slice(0, 40) || undefined,
    Company: l.company.slice(0, 100),
    Email: l.email,
    Phone: l.phone || undefined,
    Description: lines.join('\n').slice(0, 30000),
  };
  if (env.ZOHO_LEAD_SOURCE) rec.Lead_Source = env.ZOHO_LEAD_SOURCE;
  if (env.ZOHO_LEAD_OWNER_ID) rec.Owner = { id: env.ZOHO_LEAD_OWNER_ID };
  if (env.ZOHO_CUSTOM_FIELDS === 'true') {
    Object.assign(rec, {
      Service_Interest: service || undefined,
      Source_Page: l.page.slice(0, 200),
      UTM_Source: l.utm.utm_source,
      UTM_Medium: l.utm.utm_medium,
      UTM_Campaign: l.utm.utm_campaign,
      Consent_Timestamp: l.consentAt,
    });
  }
  for (const k of Object.keys(rec)) if (rec[k] === undefined) delete rec[k];
  return rec;
}

export async function createLead(env: Env, l: LeadInput): Promise<Delivery> {
  try {
    const res = await zohoFetch(env, `${env.ZOHO_API_URL}/crm/v6/Leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: [buildLead(env, l)], trigger: ['workflow'] }),
    });
    const text = await res.text();
    let data: { data?: { code?: string; message?: string }[] } = {};
    try {
      data = JSON.parse(text);
    } catch {
      /* non-JSON error */
    }
    const code = data.data?.[0]?.code;
    if (res.ok && code === 'SUCCESS') return { ok: true };
    if (code === 'DUPLICATE_DATA') return { ok: true };
    // Any other failure (outage, throttling, a missing custom field) is kept for a human or the next retry rather than lost.
    return { ok: false, retry: true, error: `crm ${res.status} ${code ?? ''} ${(data.data?.[0]?.message ?? '').slice(0, 120)}`.trim() };
  } catch (e) {
    return { ok: false, retry: true, error: `crm exception ${(e as Error).message}`.slice(0, 200) };
  }
}
