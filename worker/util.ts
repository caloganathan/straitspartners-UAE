import type { Env } from './env';

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });

export const isProd = (env: Env) => env.ENVIRONMENT === 'production';

export async function sha256(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const clientIp = (req: Request) => req.headers.get('CF-Connecting-IP') ?? '0.0.0.0';

/** Same-origin check for browser form posts (CSRF). */
export function sameOrigin(req: Request, env: Env): boolean {
  const origin = req.headers.get('Origin');
  if (!origin) return !isProd(env); // browsers always send Origin on POST; allow curl in dev only
  try {
    const o = new URL(origin);
    const site = new URL(env.SITE_ORIGIN || 'https://straitspartners.in');
    // A real same-origin post: the Origin is the host that received the request (this also covers workers.dev previews).
    return o.host === new URL(req.url).host || o.host === site.host || (!isProd(env) && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(o.host));
  } catch {
    return false;
  }
}

/** Reads JSON or form-encoded bodies into a flat string map. Rejects bodies over 24 KB. */
export async function readBody(req: Request): Promise<Record<string, string> | null> {
  const MAX = 24_000;
  const len = Number(req.headers.get('Content-Length') ?? '0');
  if (len > MAX) return null;
  const ct = req.headers.get('Content-Type') ?? '';
  try {
    // Read through a size-limited stream so chunked requests cannot skip the Content-Length check.
    const reader = req.body?.getReader();
    if (!reader) return null;
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    const text = new TextDecoder().decode(await new Blob(chunks as BlobPart[]).arrayBuffer());
    const out: Record<string, string> = {};
    if (ct.includes('application/json')) {
      const raw = JSON.parse(text) as Record<string, unknown>;
      for (const [k, v] of Object.entries(raw)) if (typeof v === 'string' || typeof v === 'number') out[k] = String(v);
      return out;
    }
    if (ct.includes('application/x-www-form-urlencoded')) {
      new URLSearchParams(text).forEach((v, k) => {
        out[k] = out[k] ? `${out[k]}, ${v}` : v;
      });
      return out;
    }
    return null; // multipart and other types are not used by the site's forms
  } catch {
    return null;
  }
}

export async function verifyTurnstile(env: Env, token: string, ip: string): Promise<boolean> {
  if (!env.TURNSTILE_SECRET) return !isProd(env); // fail closed in production, skip only in development
  if (!token) return false;
  const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ip });
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

/** Allows 5 submissions per IP per 10 minutes. */
export async function rateLimited(env: Env, req: Request): Promise<boolean> {
  const ip = await sha256(`${env.IP_SALT ?? ''}|${clientIp(req)}`);
  const bucket = Math.floor(Date.now() / 600_000);
  try {
    const row = await env.DB.prepare('INSERT INTO rate (ip_hash, bucket, n) VALUES (?1, ?2, 1) ON CONFLICT(ip_hash, bucket) DO UPDATE SET n = n + 1 RETURNING n').bind(ip, bucket).first<{ n: number }>();
    return (row?.n ?? 1) > 5;
  } catch {
    return false; // never block a real visitor because the limiter failed
  }
}

export async function alert(env: Env, event: string, detail: Record<string, unknown>): Promise<void> {
  if (!env.ALERT_WEBHOOK_URL) return;
  try {
    await fetch(env.ALERT_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Webhook-Secret': env.ALERT_WEBHOOK_SECRET ?? '' },
      body: JSON.stringify({ event, at: new Date().toISOString(), ...detail }), // never include personal data
    });
  } catch {
    /* alerting must never break the request */
  }
}

export const trim = (s: string | undefined, max: number) => (s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);
export const emailOk = (s: string) => /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/.test(s) && s.length <= 254;
