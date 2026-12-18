import type { Env } from './env';
import { alert, clientIp, emailOk, json, rateLimited, readBody, sameOrigin, trim, verifyTurnstile } from './util';
import { SERVICES, createLead, sendLeadEmail, type LeadInput } from './zoho';

const COUNTRY: Record<string, string> = { india: 'India', uae: 'UAE', gulf: 'Other Gulf', usa: 'USA', other: 'Other' };
const SIZE: Record<string, string> = { '1-19': 'Under 20 people', '20-50': '20 to 50', '51-200': '51 to 200', '201-500': '201 to 500', '500+': 'More than 500' };
const PRODUCT: Record<string, string> = {
  'zoho-books': 'Zoho Books',
  'zoho-crm': 'Zoho CRM',
  'zoho-inventory': 'Zoho Inventory',
  'zoho-one': 'Zoho One',
  'zoho-creator': 'Zoho Creator',
  'zoho-desk': 'Zoho Desk',
  'zoho-people': 'Zoho People',
  'zoho-erp': 'Zoho ERP',
  'not-sure': 'Not sure yet',
};
const SYSTEM: Record<string, string> = { tally: 'Tally', spreadsheets: 'Spreadsheets', quickbooks: 'QuickBooks', 'another-zoho': 'Zoho already', other: 'Another system', none: 'No system yet' };
const TIMELINE: Record<string, string> = { now: 'Ready to start', quarter: 'This quarter', year: 'This year', exploring: 'Exploring' };
const BUDGET: Record<string, string> = { discuss: 'Prefer to discuss after scoping', first: 'A first application', several: 'Several applications', full: 'A full rollout' };

const one = (table: Record<string, string>, raw: string | undefined) => table[trim(raw, 40)] ?? '';
const many = (table: Record<string, string>, raw: string | undefined) =>
  [...new Set(trim(raw, 400).split(',').map((s) => table[s.trim()]).filter(Boolean))].join(', ');

/** Which form sent the lead (recorded in the CRM description and the email subject). */
const SOURCES = ['contact-form', 'resource-library', 'requirement-finder'];

const wantsJson = (req: Request) => (req.headers.get('Accept') ?? '').includes('application/json') || (req.headers.get('Content-Type') ?? '').includes('application/json');

function done(req: Request, queued = false): Response {
  if (wantsJson(req)) return json({ ok: true, queued });
  return new Response(null, { status: 303, headers: { Location: '/contact/thanks/', 'Cache-Control': 'no-store' } });
}

const fail = (req: Request, status: number, error: string) => (wantsJson(req) ? json({ ok: false, error }, status) : new Response(error, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }));

/** Common guards. Returns a Response to stop, or the parsed body. */
async function guard(req: Request, env: Env): Promise<Response | Record<string, string>> {
  if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
  if (!sameOrigin(req, env)) return fail(req, 403, 'forbidden');
  const body = await readBody(req);
  if (!body) return fail(req, 400, 'bad request');
  if (trim(body.website, 50)) return done(req); // honeypot: pretend success
  // Submitted faster than a human can. A device clock that runs ahead gives a negative age and is not penalised.
  const age = Date.now() - Number(body.ts);
  if (Number(body.ts) && age >= 0 && age < 2500) return done(req);
  if (await rateLimited(env, req)) return fail(req, 429, 'too many requests');
  if (!(await verifyTurnstile(env, body['cf-turnstile-response'] ?? '', clientIp(req)))) return fail(req, 400, 'verification failed');
  return body;
}

export async function handleLead(req: Request, env: Env): Promise<Response> {
  const g = await guard(req, env);
  if (g instanceof Response) return g;
  const b = g;
  const name = trim(b.name, 120);
  const company = trim(b.company, 160);
  const email = trim(b.email, 254).toLowerCase();
  // The script sends "yes"; a native checkbox post sends "on".
  if (!name || !company || !emailOk(email) || !['yes', 'on'].includes(b.consent)) return fail(req, 422, 'invalid');
  const service = SERVICES.includes(b.service) ? b.service : '';
  let utm: Record<string, string> = {};
  try {
    const raw = JSON.parse(b.utm || '{}') as Record<string, unknown>;
    for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'referrer', 'landing']) if (typeof raw[k] === 'string') utm[k] = trim(raw[k] as string, 300);
  } catch {
    utm = {};
  }
  if (!utm.referrer) {
    const ref = req.headers.get('Referer');
    if (ref) utm.referrer = trim(ref, 300);
  }
  const page = trim(b.page, 200);
  if (!utm.landing && page) utm.landing = page;
  const lead: LeadInput = {
    name,
    company,
    email,
    phone: trim(b.phone, 40),
    service,
    message: trim(b.message, 6000),
    page,
    utm,
    source: SOURCES.includes(b.source) ? b.source : 'contact-form',
    consentAt: new Date().toISOString(),
    country: one(COUNTRY, b.country),
    companySize: one(SIZE, b.companySize),
    products: many(PRODUCT, b.products),
    currentSystem: one(SYSTEM, b.currentSystem),
    timeline: one(TIMELINE, b.timeline),
    budget: one(BUDGET, b.budget),
  };
  // The CRM record and the email to the inbox are independent: either one reaching the team is enough.
  const [r, mail] = await Promise.all([createLead(env, lead), sendLeadEmail(env, lead)]);
  if (!mail.ok && mail.retry) await alert(env, 'lead_email_failed', { reason: mail.error });
  if (r.ok) return done(req);
  // Zoho could not take it right now: queue it so the lead is never lost.
  const now = Math.floor(Date.now() / 1000);
  await env.DB.prepare('INSERT INTO pending (kind, payload, attempts, last_error, created_at, next_attempt) VALUES (?1, ?2, 1, ?3, ?4, ?5)')
    .bind('lead', JSON.stringify(lead), r.error, now, now + 900)
    .run();
  await alert(env, 'lead_queued', { reason: r.error });
  return done(req, true);
}
