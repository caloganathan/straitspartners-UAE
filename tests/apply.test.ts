import fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../worker/index';
import { DIGEST_UTC, RETRY_CRON, fileName, isDigestSlot, sendApplicationDigest, sniff } from '../worker/apply';
import { makeDb } from './helpers/d1';
import type { Env } from '../worker/env';

type Calls = { url: string; init?: RequestInit }[];
let calls: Calls;
let wdBehaviour: 'ok' | 'fail';

const makeEnv = (over: Partial<Env> = {}) =>
  ({
    ASSETS: { fetch: async () => new Response('') } as unknown as Fetcher,
    DB: makeDb(),
    ENVIRONMENT: 'production',
    SITE_ORIGIN: 'https://straitspartners.ae',
    ZOHO_ACCOUNTS_URL: 'https://accounts.zoho.com',
    ZOHO_API_URL: 'https://www.zohoapis.com',
    ZOHO_CLIENT_ID: 'cid',
    ZOHO_CLIENT_SECRET: 'cs',
    ZOHO_REFRESH_TOKEN: 'rt',
    TURNSTILE_SECRET: 'ts',
    IP_SALT: 'salt',
    WORKDRIVE_FOLDER_ID: 'folder123',
    ZOHO_MAIL_ACCOUNT_ID: '999',
    ZOHO_MAIL_API_URL: 'https://mail.zoho.com',
    CAREERS_ALERT_TO: 'hr@example.org',
    ...over,
  }) as unknown as Env & { DB: ReturnType<typeof makeDb> };

beforeEach(() => {
  calls = [];
  wdBehaviour = 'ok';
  vi.stubGlobal('fetch', async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    calls.push({ url: u, init });
    if (u.includes('siteverify')) return new Response(JSON.stringify({ success: String(init?.body).includes('response=good') }));
    if (u.includes('/oauth/v2/token')) return new Response(JSON.stringify({ access_token: 'a', expires_in: 3600 }));
    if (u.includes('/workdrive/api/v1/upload')) {
      if (wdBehaviour === 'fail') return new Response('{"errors":[{"title":"Invalid OAuth scope"}]}', { status: 401 });
      const n = calls.filter((c) => c.url.includes('/workdrive/')).length;
      return new Response(JSON.stringify({ data: [{ attributes: { resource_id: `res${n}`, Permalink: `https://workdrive.zoho.com/file/res${n}` }, type: 'files' }] }));
    }
    if (u.endsWith('/messages')) return new Response(JSON.stringify({ status: { code: 200 } }));
    return new Response('not mocked', { status: 500 });
  });
});
afterEach(() => vi.unstubAllGlobals());

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a]);
const EXE = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]);

function form(over: Record<string, string> = {}, cv: Uint8Array | null = PDF, cover?: Uint8Array) {
  const f = new FormData();
  const fields = { role: 'zoho-developer', name: 'Priya R', email: 'priya@example.org', phone: '+91 90000 00000', location: 'Coimbatore', experience: '1 year', consent: 'yes', ts: String(Date.now() - 60_000), 'cf-turnstile-response': 'good', website: '', ...over };
  for (const [k, v] of Object.entries(fields)) f.append(k, v);
  if (cv) f.append('cv', new File([cv as BlobPart], 'my cv.pdf', { type: 'application/pdf' }));
  if (cover) f.append('cover', new File([cover as BlobPart], 'cover.pdf', { type: 'application/pdf' }));
  return new Request('https://straitspartners.ae/api/apply', { method: 'POST', headers: { Accept: 'application/json', Origin: 'https://straitspartners.ae', 'CF-Connecting-IP': '203.0.113.9' }, body: f });
}

describe('POST /api/apply', () => {
  it('uploads the CV to the WorkDrive folder and records the application', async () => {
    const env = makeEnv();
    const res = await worker.fetch(form({}, PDF, PDF), env);
    expect(await res.json()).toEqual({ ok: true });
    const ups = calls.filter((c) => c.url === 'https://www.zohoapis.com/workdrive/api/v1/upload');
    expect(ups).toHaveLength(2);
    const body = ups[0].init!.body as FormData;
    expect(body.get('parent_id')).toBe('folder123');
    expect(String(body.get('filename'))).toMatch(/^\d{4}-\d{2}-\d{2} Junior Zoho Developer - Priya R - CV\.pdf$/);
    const row = env.DB.raw.prepare('SELECT * FROM applications').get() as Record<string, unknown>;
    expect(row.cv_url).toBe('https://workdrive.zoho.com/file/res1');
    expect(row.cover_url).toBe('https://workdrive.zoho.com/file/res2');
    expect(row.digested).toBe(0);
    const ack = JSON.parse(String(calls.find((c) => c.url.endsWith('/messages'))!.init!.body));
    expect(ack.toAddress).toBe('priya@example.org');
    expect(ack.subject).toBe('Thank you for applying: Junior Zoho Developer at Straits Partners');
    expect(ack.content).toContain('Dear Priya,');
  });
  it('still accepts the application when the thank-you email fails', async () => {
    const env = makeEnv({ ZOHO_MAIL_ACCOUNT_ID: '' });
    const res = await worker.fetch(form(), env);
    expect(await res.json()).toEqual({ ok: true });
    expect(env.DB.raw.prepare('SELECT COUNT(*) n FROM applications').get()).toEqual({ n: 1 });
  });
  it('rejects a file that is not PDF, DOC or DOCX by content', async () => {
    const res = await worker.fetch(form({}, EXE), makeEnv());
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ ok: false, error: 'file' });
    expect(calls.some((c) => c.url.includes('/workdrive/'))).toBe(false);
  });
  it('requires a CV, a known role and a location', async () => {
    expect((await worker.fetch(form({}, null), makeEnv())).status).toBe(422);
    expect((await worker.fetch(form({ role: 'ceo' }), makeEnv())).status).toBe(422);
    expect((await worker.fetch(form({ location: 'Mumbai' }), makeEnv())).status).toBe(422);
  });
  it('fails the Turnstile check without a valid token', async () => {
    const res = await worker.fetch(form({ 'cf-turnstile-response': 'bad' }), makeEnv());
    expect(res.status).toBe(400);
  });
  it('sends no thank-you email when the CV could not be stored', async () => {
    wdBehaviour = 'fail';
    await worker.fetch(form(), makeEnv());
    expect(calls.some((c) => c.url.endsWith('/messages'))).toBe(false);
  });
  it('tells the applicant when WorkDrive cannot store the CV, and records nothing', async () => {
    wdBehaviour = 'fail';
    const env = makeEnv();
    const res = await worker.fetch(form(), env);
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ ok: false, error: 'upload' });
    expect(env.DB.raw.prepare('SELECT COUNT(*) n FROM applications').get()).toEqual({ n: 0 });
  });
  it('refuses applications when the WorkDrive folder is not configured', async () => {
    const res = await worker.fetch(form(), makeEnv({ WORKDRIVE_FOLDER_ID: '' }));
    expect(res.status).toBe(502);
  });
  it('keeps the application when the database write fails: emails the hiring inbox at once', async () => {
    const env = makeEnv();
    env.DB.raw.exec('DROP TABLE applications');
    const res = await worker.fetch(form(), env);
    expect(await res.json()).toEqual({ ok: true });
    const mails = calls.filter((c) => c.url.endsWith('/messages')).map((c) => JSON.parse(String(c.init!.body)));
    const notice = mails.find((m) => m.toAddress === 'hr@example.org')!;
    expect(notice.subject).toBe('Careers: new application (not in digest): Junior Zoho Developer');
    expect(notice.content).toContain('https://workdrive.zoho.com/file/res1');
    expect(mails.some((m) => m.toAddress === 'priya@example.org')).toBe(true);
  });
  it('answers an unexpected exception with JSON, not a bare 500', async () => {
    const body = new ReadableStream({ pull: (c) => c.error(new Error('connection reset')) });
    const req = new Request('https://straitspartners.ae/api/apply', { method: 'POST', headers: { Accept: 'application/json', Origin: 'https://straitspartners.ae', 'Content-Type': 'multipart/form-data; boundary=x' }, body, duplex: 'half' } as RequestInit);
    const res = await worker.fetch(req, makeEnv());
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ ok: false, error: 'server' });
  });
  it('silently drops a filled honeypot', async () => {
    const res = await worker.fetch(form({ website: 'spam' }), makeEnv());
    expect(await res.json()).toEqual({ ok: true });
    expect(calls.some((c) => c.url.includes('/workdrive/'))).toBe(false);
  });
});

describe('careers never touches Zoho CRM (owner rule, 04 Nov 2026)', () => {
  it('an application, its thank-you email and the digest make no CRM call and queue no lead', async () => {
    const env = makeEnv();
    await worker.fetch(form({}, PDF, PDF), env);
    env.DB.raw.exec('DROP TABLE applications'); // the fallback email path must not reach CRM either
    await worker.fetch(form({ email: 'second@example.org' }), env);
    env.DB.raw.exec(require('node:fs').readFileSync('worker/migrations/0002_applications.sql', 'utf8'));
    await sendApplicationDigest(env);
    expect(calls.filter((c) => /\/crm\//i.test(c.url))).toEqual([]);
    expect(env.DB.raw.prepare('SELECT COUNT(*) n FROM pending').get()).toEqual({ n: 0 });
    // Only WorkDrive, Zoho Mail, OAuth and Turnstile are ever called.
    for (const c of calls) expect(c.url).toMatch(/workdrive\/api\/v1\/upload|\/messages$|oauth\/v2\/token|siteverify/);
  });
});

describe('daily careers digest', () => {
  it('emails new applications with WorkDrive links, escapes HTML and marks them sent', async () => {
    const env = makeEnv();
    await worker.fetch(form({ name: 'Ravi <b>K</b>' }), env);
    await worker.fetch(form({ role: 'accounts-assistant', email: 'ravi2@example.org' }), env);
    calls = [];
    const r = await sendApplicationDigest(env);
    expect(r).toMatchObject({ ok: true, count: 2 });
    const mail = JSON.parse(String(calls.find((c) => c.url.endsWith('/messages'))!.init!.body));
    expect(mail.toAddress).toBe('hr@example.org');
    expect(mail.subject).toMatch(/^Careers: 2 new applications/);
    expect(mail.content).toContain('https://workdrive.zoho.com/file/res1');
    expect(mail.content).toContain('Accounts Assistant: 1');
    expect(mail.content).not.toContain('<b>K</b>');
    expect(env.DB.raw.prepare('SELECT COUNT(*) n FROM applications WHERE digested = 0').get()).toEqual({ n: 0 });
  });
  it('still sends a daily note when there are no new applications', async () => {
    const env = makeEnv();
    await sendApplicationDigest(env);
    const mail = JSON.parse(String(calls.find((c) => c.url.endsWith('/messages'))!.init!.body));
    expect(mail.subject).toMatch(/^Careers: no new applications/);
  });
  it('runs on the 17:00 IST (11:30 UTC) tick of the 15-minute cron and not on other ticks', async () => {
    const env = makeEnv();
    const waits: Promise<unknown>[] = [];
    const ctx = { waitUntil: (p: Promise<unknown>) => waits.push(p) } as unknown as ExecutionContext;
    for (const t of ['2026-11-25T11:15:00Z', '2026-11-25T11:45:00Z', '2026-11-25T05:30:00Z']) {
      await worker.scheduled({ cron: RETRY_CRON, scheduledTime: Date.parse(t) } as ScheduledController, env, ctx);
    }
    await Promise.all(waits);
    expect(calls.some((c) => c.url.endsWith('/messages'))).toBe(false);
    await worker.scheduled({ cron: RETRY_CRON, scheduledTime: Date.parse('2026-11-25T11:30:00Z') } as ScheduledController, env, ctx);
    await Promise.all(waits);
    expect(calls.some((c) => c.url.endsWith('/messages'))).toBe(true);
  });
  it('has exactly one Cron Trigger and a digest slot that the 15-minute cron reaches', () => {
    const lists = [...fs.readFileSync('wrangler.jsonc', 'utf8').matchAll(/"crons":\s*\[([^\]]*)\]/g)].map((m) => JSON.parse(`[${m[1]}]`));
    expect(lists).toEqual([[RETRY_CRON]]);
    expect(DIGEST_UTC.minute % 15).toBe(0);
    expect(isDigestSlot(Date.parse('2026-11-25T11:30:00Z'))).toBe(true);
    expect(isDigestSlot(Date.parse('2026-11-25T11:30:00+05:30'))).toBe(false);
  });
});

describe('helpers', () => {
  it('sniffs file types by magic bytes', () => {
    expect(sniff(PDF)?.ext).toBe('pdf');
    expect(sniff(new Uint8Array([0x50, 0x4b, 0x03, 0x04]))?.ext).toBe('docx');
    expect(sniff(EXE)).toBeNull();
  });
  it('builds safe file names', () => {
    expect(fileName('2026-11-04', 'accounts-intern', 'A/B: "C"', 'CV', 'pdf')).toBe('2026-11-04 Accounts and Tax Intern - A B C - CV.pdf');
  });
});
