import type { Env } from './env';
import { JOB_LOCATIONS, JOB_SLUGS, JOB_TITLE } from '../src/lib/jobs';
import { escHtml, sendMail, zohoFetch, type Delivery } from './zoho';
import { alert, clientIp, emailOk, json, rateLimited, sameOrigin, trim, verifyTurnstile } from './util';

/**
 * Job applications: /api/apply stores the CV in Zoho WorkDrive and a short record in D1 for the daily digest email.
 * Owner rule (04 Nov 2026): applications NEVER create a Zoho CRM lead. This module must not import createLead or call
 * the CRM API; tests/apply.test.ts fails if it does.
 */

export const MAX_FILE = 4 * 1024 * 1024;
const MAX_BODY = 9 * 1024 * 1024 + 64 * 1024; // two files plus the text fields
const KEEP_DAYS = 30; // D1 holds only the digest record; the CV itself lives in WorkDrive
/** The Worker's only Cron Trigger (Workers Free allows 5 per account): the lead retry queue, every 15 minutes. */
export const RETRY_CRON = '*/15 * * * *';
/** Daily careers digest slot, 17:00 IST = 11:30 UTC. It runs inside the 15-minute cron, so the minute must be a multiple of 15. */
export const DIGEST_UTC = { hour: 11, minute: 30 } as const;
/** True for the 15-minute tick that falls on the digest slot (scheduledTime is the exact scheduled minute, in UTC). */
/** Careers (applications + daily digest) are on unless CAREERS_ENABLED is "false" (the UAE site has no careers pages). */
export const careersEnabled = (env: Pick<Env, 'CAREERS_ENABLED'>): boolean => env.CAREERS_ENABLED !== 'false';

export const isDigestSlot = (scheduledTime: number): boolean => {
  const d = new Date(scheduledTime);
  return d.getUTCHours() === DIGEST_UTC.hour && d.getUTCMinutes() === DIGEST_UTC.minute;
};

const wantsJson = (req: Request) => (req.headers.get('Accept') ?? '').includes('application/json');
const fail = (req: Request, status: number, error: string) => (wantsJson(req) ? json({ ok: false, error }, status) : new Response(`Application not sent (${error}). Please go back and try again, or email your CV to connect@straitspartners.co.`, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }));
const done = (req: Request) => (wantsJson(req) ? json({ ok: true }) : new Response(null, { status: 303, headers: { Location: '/careers/thanks/', 'Cache-Control': 'no-store' } }));

type Kind = { ext: string; type: string };
/** Accepts PDF, DOC and DOCX by content, not by the name the browser sent. */
export function sniff(b: Uint8Array): Kind | null {
  const h = (...x: number[]) => x.every((v, i) => b[i] === v);
  if (h(0x25, 0x50, 0x44, 0x46)) return { ext: 'pdf', type: 'application/pdf' };
  if (h(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1)) return { ext: 'doc', type: 'application/msword' };
  if (h(0x50, 0x4b, 0x03, 0x04)) return { ext: 'docx', type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
  return null;
}

/** A WorkDrive-safe file name: "2026-11-04 Junior Zoho Developer - Priya R - CV.pdf". */
export function fileName(date: string, role: string, name: string, label: string, ext: string): string {
  const clean = (s: string) => s.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  return `${date} ${clean(JOB_TITLE[role] ?? role)} - ${clean(name)} - ${label}.${ext}`;
}

/** Uploads one file to the WorkDrive folder. Returns the file's link. */
export async function uploadToWorkDrive(env: Env, name: string, kind: Kind, bytes: Uint8Array): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  if (!env.WORKDRIVE_FOLDER_ID) return { ok: false, error: 'workdrive not configured' };
  const form = new FormData();
  form.append('parent_id', env.WORKDRIVE_FOLDER_ID);
  form.append('filename', name);
  form.append('override-name-exist', 'false');
  form.append('content', new File([bytes as BlobPart], name, { type: kind.type }));
  const endpoint = env.WORKDRIVE_UPLOAD_URL || `${env.ZOHO_API_URL}/workdrive/api/v1/upload`;
  try {
    const res = await zohoFetch(env, endpoint, { method: 'POST', body: form });
    const text = await res.text();
    let data: { data?: { attributes?: { Permalink?: string; permalink?: string; resource_id?: string } }[] } = {};
    try {
      data = JSON.parse(text);
    } catch {
      /* non-JSON error page */
    }
    const a = data.data?.[0]?.attributes;
    if (res.ok && a && (a.resource_id || a.Permalink || a.permalink)) {
      return { ok: true, url: a.Permalink || a.permalink || `https://workdrive.zoho.com/file/${a.resource_id}` };
    }
    return { ok: false, error: `workdrive ${res.status} ${text.slice(0, 140)}` };
  } catch (e) {
    return { ok: false, error: `workdrive exception ${(e as Error).message}`.slice(0, 200) };
  }
}

/** Reads a multipart body with a hard size cap (a chunked upload cannot skip the Content-Length check). */
async function readForm(req: Request): Promise<FormData | null> {
  if (Number(req.headers.get('Content-Length') ?? '0') > MAX_BODY) return null;
  const ct = req.headers.get('Content-Type') ?? '';
  if (!ct.includes('multipart/form-data')) return null;
  const reader = req.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done: end, value } = await reader.read();
    if (end) break;
    total += value.byteLength;
    if (total > MAX_BODY) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  try {
    return await new Response(new Blob(chunks as BlobPart[]), { headers: { 'Content-Type': ct } }).formData();
  } catch {
    return null;
  }
}

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === 'string' ? v : '';
};

async function fileOf(f: FormData, k: string): Promise<{ kind: Kind; bytes: Uint8Array } | 'missing' | 'bad'> {
  const v = f.get(k) as unknown;
  if (!v || typeof v === 'string' || typeof (v as Blob).arrayBuffer !== 'function' || (v as Blob).size === 0) return 'missing';
  const blob = v as Blob;
  if (blob.size > MAX_FILE) return 'bad';
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const kind = sniff(bytes);
  return kind ? { kind, bytes } : 'bad';
}

/** Never lets an exception surface as a non-JSON 500: log it (Workers Logs), alert, and answer with a code the form shows. */
export async function handleApply(req: Request, env: Env): Promise<Response> {
  try {
    return await apply(req, env);
  } catch (e) {
    const msg = (e as Error).message ?? String(e);
    console.error('apply failed', msg);
    await alert(env, 'application_error', { reason: msg.slice(0, 200) });
    return fail(req, 500, 'server');
  }
}

async function apply(req: Request, env: Env): Promise<Response> {
  if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
  if (!sameOrigin(req, env)) return fail(req, 403, 'forbidden');
  const f = await readForm(req);
  if (!f) return fail(req, 413, 'file');
  if (trim(str(f, 'website'), 50)) return done(req); // honeypot
  const age = Date.now() - Number(str(f, 'ts'));
  if (Number(str(f, 'ts')) && age >= 0 && age < 4000) return done(req);
  if (await rateLimited(env, req)) return fail(req, 429, 'too many requests');
  if (!(await verifyTurnstile(env, str(f, 'cf-turnstile-response'), clientIp(req)))) return fail(req, 400, 'verification failed');

  const role = str(f, 'role');
  const name = trim(str(f, 'name'), 120);
  const email = trim(str(f, 'email'), 254).toLowerCase();
  const phone = trim(str(f, 'phone'), 40);
  const location = str(f, 'location');
  if (!JOB_SLUGS.includes(role) || !name || !emailOk(email) || !phone || !(JOB_LOCATIONS as readonly string[]).includes(location) || !['yes', 'on'].includes(str(f, 'consent'))) return fail(req, 422, 'invalid');
  const cv = await fileOf(f, 'cv');
  if (cv === 'missing' || cv === 'bad') return fail(req, 422, 'file');
  const cover = await fileOf(f, 'cover');
  if (cover === 'bad') return fail(req, 422, 'file');

  const date = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10); // IST date for the file name
  const up = await uploadToWorkDrive(env, fileName(date, role, name, 'CV', cv.kind.ext), cv.kind, cv.bytes);
  if (!up.ok) {
    // The CV could not be stored: tell the applicant now (they can retry or email it) rather than accept and lose it.
    await alert(env, 'application_upload_failed', { reason: up.error });
    return fail(req, 502, 'upload');
  }
  let coverUrl = '';
  if (cover !== 'missing') {
    const c = await uploadToWorkDrive(env, fileName(date, role, name, 'Cover letter', cover.kind.ext), cover.kind, cover.bytes);
    if (c.ok) coverUrl = c.url;
  }
  const linkedin = trim(str(f, 'linkedin'), 200);
  const rec = {
    role,
    name,
    email,
    phone,
    location,
    experience: trim(str(f, 'experience'), 80),
    qualification: trim(str(f, 'qualification'), 120),
    notice: trim(str(f, 'notice'), 80),
    linkedin: /^https:\/\//.test(linkedin) ? linkedin : '',
    message: trim(str(f, 'message'), 3000),
    cv_url: up.url,
    cover_url: coverUrl,
  };
  try {
    await env.DB.prepare(
      'INSERT INTO applications (role, name, email, phone, location, experience, qualification, notice, linkedin, message, cv_url, cover_url, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)',
    )
      .bind(rec.role, rec.name, rec.email, rec.phone, rec.location, rec.experience, rec.qualification, rec.notice, rec.linkedin, rec.message, rec.cv_url, rec.cover_url, Math.floor(Date.now() / 1000))
      .run();
  } catch (e) {
    // The CV is already safe in WorkDrive. Do not fail the applicant: email the hiring inbox now instead of in the digest.
    const msg = (e as Error).message ?? String(e);
    console.error('apply: D1 insert failed', msg);
    await alert(env, 'application_db_failed', { reason: msg.slice(0, 200) });
    const to = env.CAREERS_ALERT_TO || env.MAIL_TO || 'connect@straitspartners.co';
    await sendMail(env, { to, subject: `Careers: new application (not in digest): ${JOB_TITLE[role]}`, html: `<p>The website could not save this application to its database (${escHtml(msg.slice(0, 160))}), so it will not appear in the daily digest. Details:</p>${digestHtml([{ id: 0, created_at: Math.floor(Date.now() / 1000), ...rec }], '')}` });
  }
  // Acknowledge the applicant. A failed thank-you email must never fail an application that is already stored.
  const ack = await sendMail(env, { to: email, subject: `Thank you for applying: ${JOB_TITLE[role]} at Straits Partners`, html: thankYouHtml(name, role, location) });
  if (!ack.ok && ack.retry) await alert(env, 'application_ack_failed', { reason: ack.error });
  return done(req);
}

/** The email the applicant receives after a successful submission. */
export function thankYouHtml(name: string, role: string, location: string): string {
  const first = escHtml(name.trim().split(/\s+/)[0] || name);
  const title = escHtml(JOB_TITLE[role] ?? role);
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#12213a;max-width:600px">
<p>Dear ${first},</p>
<p>Thank you for applying for the <strong>${title}</strong> role at Straits Partners (${escHtml(location)}). We have received your application and CV.</p>
<p><strong>What happens next</strong></p>
<ol>
<li>Our hiring team reviews every application.</li>
<li>If your profile matches the role, we will contact you by email or phone to arrange a short practical exercise and an interview.</li>
<li>We aim to respond to shortlisted candidates within two weeks.</li>
</ol>
<p>To update your application, reply to this email from the address you applied with. You can see all open roles at <a href="https://straitspartners.in/careers/">straitspartners.in/careers</a>.</p>
<p>Regards,<br>Hiring Team<br>Straits Partners LLP</p>
<p style="color:#666;font-size:12px">You received this email because you applied on straitspartners.in. Your details are used only for recruitment, as described in our <a href="https://straitspartners.in/privacy-policy/">privacy policy</a>.</p>
</div>`;
}

interface AppRow {
  id: number;
  role: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  experience: string;
  qualification: string;
  notice: string;
  linkedin: string;
  message: string;
  cv_url: string;
  cover_url: string;
  created_at: number;
}

export function digestHtml(rows: AppRow[], folderUrl: string): string {
  const link = (u: string, t: string) => (u ? `<a href="${escHtml(u)}">${t}</a>` : '-');
  const byRole = JOB_SLUGS.map((s) => `${escHtml(JOB_TITLE[s])}: ${rows.filter((r) => r.role === s).length}`).join(' &middot; ');
  const head = rows.length
    ? `<p><strong>${rows.length} new application${rows.length === 1 ? '' : 's'}</strong> since the last digest.</p><p>${byRole}</p>`
    : '<p>No new applications since the last digest.</p>';
  const table = rows.length
    ? `<table cellpadding="6" style="border-collapse:collapse;font-size:14px"><tr>${['Role', 'Name', 'Location', 'Experience', 'Qualification', 'Notice', 'Contact', 'Files', 'Note']
        .map((h) => `<th style="border:1px solid #ddd;background:#f5f7fa;text-align:left">${h}</th>`)
        .join('')}</tr>${rows
        .map((r) => {
          const cells = [
            escHtml(JOB_TITLE[r.role] ?? r.role),
            escHtml(r.name) + (r.linkedin ? `<br>${link(r.linkedin, 'LinkedIn')}` : ''),
            escHtml(r.location),
            escHtml(r.experience || '-'),
            escHtml(r.qualification || '-'),
            escHtml(r.notice || '-'),
            `${escHtml(r.email)}<br>${escHtml(r.phone)}`,
            `${link(r.cv_url, 'CV')}${r.cover_url ? `<br>${link(r.cover_url, 'Cover letter')}` : ''}`,
            escHtml((r.message || '-').slice(0, 300)),
          ];
          return `<tr>${cells.map((c) => `<td style="border:1px solid #ddd;vertical-align:top">${c}</td>`).join('')}</tr>`;
        })
        .join('')}</table>`
    : '';
  const folder = folderUrl ? `<p>All CVs: ${link(folderUrl, 'open the WorkDrive folder')}</p>` : '';
  return `${head}${table}${folder}<p style="color:#666;font-size:12px">Sent daily at 17:00 IST by the straitspartners.in Worker. Applicant records are removed from the website database after ${KEEP_DAYS} days; the files stay in WorkDrive.</p>`;
}

/** Daily at 17:00 IST: email the hiring inbox a digest of new applications with WorkDrive links. Sent even when there are none. */
export async function sendApplicationDigest(env: Env): Promise<Delivery & { count?: number }> {
  const now = Math.floor(Date.now() / 1000);
  const rows = (await env.DB.prepare('SELECT * FROM applications WHERE digested = 0 ORDER BY role, id LIMIT 200').all<AppRow>()).results;
  const to = env.CAREERS_ALERT_TO || env.MAIL_TO || 'connect@straitspartners.co';
  const day = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
  const subject = rows.length ? `Careers: ${rows.length} new application${rows.length === 1 ? '' : 's'} (${day})` : `Careers: no new applications (${day})`;
  const folderUrl = env.WORKDRIVE_FOLDER_ID ? `https://workdrive.zoho.com/folder/${env.WORKDRIVE_FOLDER_ID}` : '';
  const r = await sendMail(env, { to, subject, html: digestHtml(rows, folderUrl) });
  if (r.ok && rows.length) {
    await env.DB.prepare(`UPDATE applications SET digested = 1 WHERE id IN (${rows.map(() => '?').join(',')})`).bind(...rows.map((x) => x.id)).run();
  }
  if (!r.ok) await alert(env, 'careers_digest_failed', { reason: r.error });
  await env.DB.prepare('DELETE FROM applications WHERE digested = 1 AND created_at < ?1').bind(now - KEEP_DAYS * 86400).run();
  return { ...r, count: rows.length };
}
