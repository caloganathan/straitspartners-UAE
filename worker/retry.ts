import type { Env } from './env';
import { createLead, type LeadInput } from './zoho';
import { alert } from './util';

const MAX_ATTEMPTS = 8;
const ALERT_AFTER = 3;
const PURGE_DEAD_AFTER_DAYS = 30;

interface Row {
  id: number;
  payload: string;
  attempts: number;
}

/** Cron (every 15 minutes): re-deliver queued leads, with exponential back-off. */
export async function retryFailed(env: Env): Promise<{ delivered: number; failed: number }> {
  const now = Math.floor(Date.now() / 1000);
  const rows = (await env.DB.prepare("SELECT id, payload, attempts FROM pending WHERE status = 'pending' AND next_attempt <= ?1 ORDER BY id LIMIT 25").bind(now).all<Row>()).results;
  let delivered = 0;
  let failed = 0;
  for (const row of rows) {
    let lead: LeadInput;
    try {
      lead = JSON.parse(row.payload) as LeadInput;
    } catch {
      // A corrupt row must not block the rows behind it: park it as dead for a human.
      await env.DB.prepare("UPDATE pending SET status = 'dead', last_error = 'corrupt payload' WHERE id = ?1").bind(row.id).run();
      failed++;
      continue;
    }
    const r = await createLead(env, lead);
    if (r.ok) {
      await env.DB.prepare('DELETE FROM pending WHERE id = ?1').bind(row.id).run();
      delivered++;
      continue;
    }
    failed++;
    const attempts = row.attempts + 1;
    const dead = attempts >= MAX_ATTEMPTS;
    const backoff = Math.min(900 * 2 ** attempts, 6 * 3600);
    await env.DB.prepare('UPDATE pending SET attempts = ?2, last_error = ?3, next_attempt = ?4, status = ?5 WHERE id = ?1').bind(row.id, attempts, r.error, now + backoff, dead ? 'dead' : 'pending').run();
    if (attempts >= ALERT_AFTER) {
      const upd = await env.DB.prepare('UPDATE pending SET alerted = 1 WHERE id = ?1 AND (alerted = 0 OR ?2 = 1)').bind(row.id, dead ? 1 : 0).run();
      if (upd.meta.changes) await alert(env, dead ? 'delivery_dead' : 'delivery_failing', { attempts, reason: r.error });
    }
  }
  // Minimise personal data: remove dead rows after 30 days and old rate-limit buckets.
  await env.DB.prepare("DELETE FROM pending WHERE status = 'dead' AND created_at < ?1").bind(now - PURGE_DEAD_AFTER_DAYS * 86400).run();
  await env.DB.prepare('DELETE FROM rate WHERE bucket < ?1').bind(Math.floor(Date.now() / 600_000) - 6).run();
  return { delivered, failed };
}
