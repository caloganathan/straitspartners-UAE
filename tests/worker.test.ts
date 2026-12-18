import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../worker/index';
import { buildLead, type LeadInput } from '../worker/zoho';
import { retryFailed } from '../worker/retry';
import { makeDb } from './helpers/d1';
import type { Env } from '../worker/env';

type Calls = { url: string; init?: RequestInit }[];
let calls: Calls;
let crmBehaviour: 'ok' | 'fail500' | 'invalid';
let mailBehaviour: 'ok' | 'fail';

function makeEnv(over: Partial<Env> = {}): Env & { DB: ReturnType<typeof makeDb> } {
  return {
    ASSETS: { fetch: async () => new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } }) } as unknown as Fetcher,
    DB: makeDb(),
    ENVIRONMENT: 'production',
    SITE_ORIGIN: 'https://straitspartners.ae',
    ZOHO_ACCOUNTS_URL: 'https://accounts.zoho.in',
    ZOHO_API_URL: 'https://www.zohoapis.in',
    ZOHO_CUSTOM_FIELDS: 'false',
    ZOHO_CLIENT_ID: 'cid',
    ZOHO_CLIENT_SECRET: 'csecret',
    ZOHO_REFRESH_TOKEN: 'rtoken',
    TURNSTILE_SECRET: 'tsecret',
    GITHUB_OAUTH_CLIENT_ID: 'gid',
    GITHUB_OAUTH_CLIENT_SECRET: 'gsecret',
    IP_SALT: 'salt',
    ...over,
  } as unknown as Env & { DB: ReturnType<typeof makeDb> };
}

beforeEach(() => {
  calls = [];
  crmBehaviour = 'ok';
  mailBehaviour = 'ok';
  vi.stubGlobal('fetch', async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    calls.push({ url: u, init });
    if (u.includes('turnstile/v0/siteverify')) return new Response(JSON.stringify({ success: String(init?.body).includes('response=good') }));
    if (u.includes('/oauth/v2/token')) return new Response(JSON.stringify({ access_token: 'access123', expires_in: 3600 }));
    if (u.includes('/crm/v6/Leads')) {
      if (crmBehaviour === 'fail500') return new Response('boom', { status: 500 });
      if (crmBehaviour === 'invalid') return new Response(JSON.stringify({ data: [{ code: 'INVALID_DATA', message: 'invalid field' }] }), { status: 400 });
      return new Response(JSON.stringify({ data: [{ code: 'SUCCESS', status: 'success' }] }), { status: 201 });
    }
    if (u.includes('/api/accounts/') && u.endsWith('/messages')) {
      if (mailBehaviour === 'fail') return new Response(JSON.stringify({ status: { code: 500, description: 'boom' } }), { status: 500 });
      return new Response(JSON.stringify({ status: { code: 200, description: 'success' } }));
    }
    return new Response('not mocked: ' + u, { status: 500 });
  });
});
afterEach(() => vi.unstubAllGlobals());

const post = (path: string, body: Record<string, unknown>, headers: Record<string, string> = {}) =>
  new Request(`https://straitspartners.ae${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', Origin: 'https://straitspartners.ae', 'CF-Connecting-IP': '203.0.113.7', ...headers },
    body: JSON.stringify(body),
  });

const goodLead = { name: 'Asha Raman', company: 'Example Traders', email: 'asha@example.org', phone: '+91 90000 00000', service: 'data-migration', message: 'We want to move from Tally to Zoho Books.', consent: 'yes', page: '/services/data-migration/', ts: String(Date.now() - 10_000), 'cf-turnstile-response': 'good', website: '', source: 'contact-form' };

describe('POST /api/lead/', () => {
  it('creates a Zoho CRM lead on the India data centre and returns ok', async () => {
    const env = makeEnv();
    const res = await worker.fetch(post('/api/lead/', goodLead), env);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, queued: false });
    const crm = calls.find((c) => c.url.includes('/crm/v6/Leads'))!;
    expect(crm.url.startsWith('https://www.zohoapis.in/')).toBe(true);
    expect(calls.find((c) => c.url.includes('/oauth/v2/token'))!.url.startsWith('https://accounts.zoho.in/')).toBe(true);
    const sent = JSON.parse(String(crm.init!.body));
    expect(sent.data[0].Last_Name).toBe('Raman');
    expect(sent.data[0].First_Name).toBe('Asha');
    expect(sent.data[0].Email).toBe('asha@example.org');
    expect(sent.data[0].Description).toContain('Data migration');
    expect(sent.data[0].Description).toContain('Consent recorded');
    expect(sent.data[0].Description).toContain('Landing page: /services/data-migration/');
    expect(sent.trigger).toEqual(['workflow']);
  });

  it('accepts a native form post (consent=on, urlencoded) and redirects to the thank-you page', async () => {
    const env = makeEnv({ ENVIRONMENT: 'development', TURNSTILE_SECRET: '' } as Partial<Env>);
    const body = new URLSearchParams({ name: 'Asha Raman', company: 'Example Traders', email: 'asha@example.org', consent: 'on', ts: String(Date.now() - 10_000) }).toString();
    const res = await worker.fetch(new Request('https://straitspartners.ae/api/lead/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: 'https://straitspartners.ae', 'CF-Connecting-IP': '203.0.113.20' }, body }), env);
    expect(res.status).toBe(303);
    expect(res.headers.get('Location')).toBe('/contact/thanks/');
  });

  it('does not drop a lead because the visitor device clock is ahead of the server', async () => {
    const res = await worker.fetch(post('/api/lead/', { ...goodLead, ts: String(Date.now() + 60_000) }), makeEnv());
    expect(res.status).toBe(200);
    expect(calls.some((c) => c.url.includes('/crm/v6/Leads'))).toBe(true);
  });

  it('rejects oversized bodies, including chunked ones without Content-Length', async () => {
    const big = JSON.stringify({ ...goodLead, message: 'x'.repeat(30_000) });
    const stream = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(big)); c.close(); } });
    const req = new Request('https://straitspartners.ae/api/lead/', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', Origin: 'https://straitspartners.ae' }, body: stream, duplex: 'half' } as RequestInit);
    expect((await worker.fetch(req, makeEnv())).status).toBe(400);
  });

  it('rejects a missing consent flag', async () => {
    const res = await worker.fetch(post('/api/lead/', { ...goodLead, consent: 'no' }), makeEnv());
    expect(res.status).toBe(422);
    expect(calls.some((c) => c.url.includes('/crm/v6/Leads'))).toBe(false);
  });

  it('pretends success for honeypot and too-fast submissions without creating a lead', async () => {
    const a = await worker.fetch(post('/api/lead/', { ...goodLead, website: 'http://spam.example' }), makeEnv());
    expect(a.status).toBe(200);
    const b = await worker.fetch(post('/api/lead/', { ...goodLead, ts: String(Date.now()) }), makeEnv());
    expect(b.status).toBe(200);
    expect(calls.some((c) => c.url.includes('/crm/v6/Leads'))).toBe(false);
  });

  it('fails closed on a bad Turnstile token and a foreign origin', async () => {
    expect((await worker.fetch(post('/api/lead/', { ...goodLead, 'cf-turnstile-response': 'bad' }), makeEnv())).status).toBe(400);
    expect((await worker.fetch(post('/api/lead/', goodLead, { Origin: 'https://evil.example' }), makeEnv())).status).toBe(403);
  });

  it('accepts a same-origin post on a preview host (workers.dev) and still refuses other origins', async () => {
    const preview = (origin: string) =>
      new Request('https://straitspartners-web.example.workers.dev/api/lead/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', Origin: origin, 'CF-Connecting-IP': '203.0.113.9' },
        body: JSON.stringify(goodLead),
      });
    expect((await worker.fetch(preview('https://straitspartners-web.example.workers.dev'), makeEnv())).status).toBe(200);
    expect((await worker.fetch(preview('https://evil.example'), makeEnv())).status).toBe(403);
  });

  it('queues the lead when the CRM is down, and the cron job delivers it later', async () => {
    const env = makeEnv();
    crmBehaviour = 'fail500';
    const res = await worker.fetch(post('/api/lead/', goodLead), env);
    expect(await res.json()).toEqual({ ok: true, queued: true });
    expect(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM pending').get()).toEqual({ n: 1 });
    crmBehaviour = 'ok';
    env.DB.raw.exec('UPDATE pending SET next_attempt = 0');
    const r = await retryFailed(env);
    expect(r.delivered).toBe(1);
    expect(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM pending').get()).toEqual({ n: 0 });
  });

  it('a corrupt queued row does not block the rows behind it', async () => {
    const env = makeEnv();
    env.DB.raw.exec("INSERT INTO pending (kind, payload, attempts, created_at, next_attempt) VALUES ('lead', '{not json', 0, strftime('%s','now'), 0)");
    env.DB.raw.exec(`INSERT INTO pending (kind, payload, attempts, created_at, next_attempt) VALUES ('lead', '${JSON.stringify({ name: 'A B', company: 'C', email: 'a@example.org', phone: '', service: '', message: '', page: '/', utm: {}, source: 'contact-form', consentAt: '2026-10-13T00:00:00.000Z' })}', 0, 2, 0)`);
    const r = await retryFailed(env);
    expect(r.delivered).toBe(1);
    expect(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM pending WHERE status = 'dead'").get()).toEqual({ n: 1 });
  });

  it('rate limits after five submissions from one address', async () => {
    const env = makeEnv();
    let last = 200;
    for (let i = 0; i < 7; i++) last = (await worker.fetch(post('/api/lead/', goodLead), env)).status;
    expect(last).toBe(429);
  });

  it('answers non-POST requests with 405', async () => {
    const res = await worker.fetch(new Request('https://straitspartners.ae/api/lead/'), makeEnv());
    expect(res.status).toBe(405);
  });
});

describe('email to the company inbox (Zoho Mail API)', () => {
  const mailEnv = () => makeEnv({ ZOHO_MAIL_ACCOUNT_ID: '12345', ZOHO_MAIL_API_URL: 'https://mail.zoho.in', MAIL_TO: 'connect@straitspartners.co', MAIL_FROM: 'connect@straitspartners.co' } as Partial<Env>);
  it('emails a summary of a requirement-finder lead to connect@straitspartners.co, escaping HTML', async () => {
    const res = await worker.fetch(post('/api/lead/', { ...goodLead, source: 'requirement-finder', company: 'Acme <script>', message: 'Requirement finder\n\nSuggested Zoho apps: Zoho Books' }), mailEnv());
    expect(res.status).toBe(200);
    const mail = calls.find((c) => c.url.includes('/api/accounts/12345/messages'))!;
    expect(mail.url.startsWith('https://mail.zoho.in/')).toBe(true);
    const body = JSON.parse(String(mail.init!.body));
    expect(body.toAddress).toBe('connect@straitspartners.co');
    expect(body.subject).toContain('requirement-finder');
    expect(body.content).toContain('Suggested Zoho apps: Zoho Books');
    expect(body.content).not.toContain('<script>');
    const crm = JSON.parse(String(calls.find((c) => c.url.includes('/crm/v6/Leads'))!.init!.body));
    expect(crm.data[0].Description).toContain('Via: requirement-finder');
  });
  it('still succeeds when the email fails, because the CRM has the lead', async () => {
    mailBehaviour = 'fail';
    const res = await worker.fetch(post('/api/lead/', goodLead), mailEnv());
    expect(await res.json()).toEqual({ ok: true, queued: false });
  });
  it('still reaches the inbox when the CRM is down', async () => {
    crmBehaviour = 'fail500';
    const env = mailEnv();
    const res = await worker.fetch(post('/api/lead/', goodLead), env);
    expect(await res.json()).toEqual({ ok: true, queued: true });
    expect(calls.some((c) => c.url.includes('/messages'))).toBe(true);
  });
  it('skips email when the mail account is not configured', async () => {
    await worker.fetch(post('/api/lead/', goodLead), makeEnv());
    expect(calls.some((c) => c.url.includes('/messages'))).toBe(false);
  });
  it('records an unknown form source as the contact form', async () => {
    await worker.fetch(post('/api/lead/', { ...goodLead, source: 'evil' }), makeEnv());
    const crm = JSON.parse(String(calls.find((c) => c.url.includes('/crm/v6/Leads'))!.init!.body));
    expect(crm.data[0].Description).toContain('Via: contact-form');
  });
});

describe('buildLead', () => {
  const lead: LeadInput = { name: 'Asha Raman', company: 'Example Traders', email: 'a@example.org', phone: '', service: 'zoho-development', message: '', page: '/', utm: { utm_source: 'linkedin' }, source: 'contact-form', consentAt: '2026-10-13T00:00:00.000Z' };
  it('keeps detail in Description until custom fields exist', () => {
    const rec = buildLead(makeEnv(), { ...lead, country: 'India', products: 'Zoho Books', utm: { ...lead.utm, landing: '/zoho-ai/', referrer: 'https://www.google.com/' } });
    expect(rec.Description).toContain('utm_source=linkedin');
    expect(rec.Description).toContain('Country: India');
    expect(rec.Description).toContain('Landing page: /zoho-ai/');
    expect(rec.Description).toContain('Referrer: https://www.google.com/');
    expect(rec.Service_Interest).toBeUndefined();
  });
  it('fills custom fields when enabled', () => {
    const rec = buildLead(makeEnv({ ZOHO_CUSTOM_FIELDS: 'true' }), lead);
    expect(rec.Service_Interest).toBe('Zoho development');
    expect(rec.UTM_Source).toBe('linkedin');
  });
});

describe('routing', () => {
  it('serves /api/health', async () => {
    const res = await worker.fetch(new Request('https://straitspartners.ae/api/health'), makeEnv());
    expect(await res.json()).toEqual({ ok: true, env: 'production' });
  });
  it('redirects www and http to the apex with 301', async () => {
    const a = await worker.fetch(new Request('https://www.straitspartners.ae/about/?utm_source=x'), makeEnv());
    expect(a.status).toBe(301);
    expect(a.headers.get('Location')).toBe('https://straitspartners.ae/about/?utm_source=x');
    const b = await worker.fetch(new Request('http://straitspartners.ae/about/'), makeEnv());
    expect(b.status).toBe(301);
  });
  it('resolves legacy paths and the trailing slash on www and http in the same single hop (SP-02)', async () => {
    const env = makeEnv();
    const cases: [string, string][] = [
      ['https://www.straitspartners.ae/zoho-products/zoho-books?utm_source=x', 'https://straitspartners.ae/zoho-products/zoho-books/?utm_source=x'],
      ['http://straitspartners.ae/2025/10/04/old-post/', 'https://straitspartners.ae/blogs/'],
      ['http://www.straitspartners.ae/', 'https://straitspartners.ae/'],
      ['https://www.straitspartners.ae/blogs/feed.xml', 'https://straitspartners.ae/blogs/feed.xml'],
    ];
    for (const [from, to] of cases) {
      const res = await worker.fetch(new Request(from), env);
      expect(res.status, from).toBe(301);
      expect(res.headers.get('Location'), from).toBe(to);
    }
    expect((await worker.fetch(new Request('https://www.straitspartners.ae/tag/automation/'), env)).status).toBe(410);
    const post = await worker.fetch(new Request('http://straitspartners.ae/api/lead/', { method: 'POST', body: '{}' }), env);
    expect(post.status).toBe(308);
  });
  it('sends an alias host to the final page on the canonical origin in one hop', async () => {
    const a = await worker.fetch(new Request('https://straitspartners.co/2025/10/04/zoho-one/?utm_source=x'), makeEnv());
    expect(a.status).toBe(301);
    expect(a.headers.get('Location')).toBe('https://straitspartners.ae/blogs/?utm_source=x');
    const b = await worker.fetch(new Request('https://straitspartners.co/about/'), makeEnv());
    expect(b.headers.get('Location')).toBe('https://straitspartners.ae/about/');
  });
  it('serves India-only paths as they are (no legacy table on .ae) and gives 410 for WordPress admin paths', async () => {
    const a = await worker.fetch(new Request('https://straitspartners.ae/zoho-developer/'), makeEnv());
    expect(a.status).not.toBe(301);
    expect((await worker.fetch(new Request('https://straitspartners.ae/wp-admin/'), makeEnv())).status).toBe(410);
  });
  it('never redirects the old domain to another host and keeps the method for non-GET requests', async () => {
    const a = await worker.fetch(new Request('https://straitspartners.co//evil.example/x/'), makeEnv());
    expect(new URL(a.headers.get('Location')!).origin).toBe('https://straitspartners.ae');
    const b = await worker.fetch(new Request('https://straitspartners.co/api/lead/', { method: 'POST', body: '{}' }), makeEnv());
    expect(b.status).toBe(308);
    expect(new URL(b.headers.get('Location')!).origin).toBe('https://straitspartners.ae');
  });
  it('turns off /api/apply when CAREERS_ENABLED is "false" (market sites without careers pages)', async () => {
    const req = () => new Request('https://straitspartners.ae/api/apply/', { method: 'POST', body: '{}', headers: { Origin: 'https://straitspartners.ae' } });
    const off = await worker.fetch(req(), { ...makeEnv(), CAREERS_ENABLED: 'false' });
    expect(off.status).toBe(404);
    const on = await worker.fetch(req(), makeEnv());
    expect(on.status).not.toBe(404);
  });
  it('adds security headers to HTML', async () => {
    const res = await worker.fetch(new Request('https://straitspartners.ae/'), makeEnv());
    expect(res.headers.get('Content-Security-Policy')).toContain("default-src 'self'");
    expect(res.headers.get('Strict-Transport-Security')).toContain('max-age=');
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
  });
  it('marks preview hosts noindex and leaves the production host indexable', async () => {
    const prod = await worker.fetch(new Request('https://straitspartners.ae/'), makeEnv());
    expect(prod.headers.get('X-Robots-Tag')).toBeNull();
    const prev = await worker.fetch(new Request('https://straitspartners-web.example.workers.dev/'), makeEnv());
    expect(prev.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
  });
  it('keeps the RSS feed out of the index', async () => {
    const res = await worker.fetch(new Request('https://straitspartners.ae/blogs/feed.xml'), makeEnv());
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex');
  });
  it('returns 410 for a retired tag archive', async () => {
    const res = await worker.fetch(new Request('https://straitspartners.ae/tag/zoho/'), makeEnv());
    expect(res.status).toBe(410);
  });
});
