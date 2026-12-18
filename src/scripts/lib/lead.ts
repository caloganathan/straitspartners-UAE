// Shared form plumbing for the enquiry form and the requirement finder: hidden context fields, a lazily loaded
// Cloudflare Turnstile widget, JSON submission to /api/lead, and a fresh token after any failure.
declare global {
  interface Window {
    turnstile?: { render: (el: HTMLElement, opts: Record<string, unknown>) => string; reset: (id?: string) => void };
  }
}

export const siteKey = () => document.documentElement.dataset.turnstile ?? '';
let scriptRequested = false;
const pending: (() => void)[] = [];

export function whenTurnstile(cb: () => void) {
  if (window.turnstile) return cb();
  pending.push(cb);
  if (scriptRequested) return;
  scriptRequested = true;
  const s = document.createElement('script');
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  s.async = true;
  s.onload = () => pending.splice(0).forEach((f) => f());
  document.head.appendChild(s);
}

const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const;

/** First-touch landing page, referrer and campaign parameters, captured in scripts/attribution.ts. */
export function campaignData(): string {
  const q = new URLSearchParams(location.search);
  const out: Record<string, string> = {};
  try {
    const saved = JSON.parse(sessionStorage.getItem('sp-attribution') || '{}') as Record<string, unknown>;
    for (const [k, v] of Object.entries(saved)) if (typeof v === 'string' && v) out[k] = v.slice(0, 300);
  } catch {
    /* private mode */
  }
  if (!out.landing) out.landing = location.pathname;
  for (const k of UTM_KEYS) if (q.get(k) && !out[k]) out[k] = (q.get(k) as string).slice(0, 160);
  if (!out.referrer && document.referrer) out.referrer = document.referrer.slice(0, 300);
  return JSON.stringify(out);
}

/**
 * Wires a lead form. `extra()` adds fields at submit time (for example the requirement summary).
 * On success the browser goes to `form.dataset.thanks`, or `onSuccess` runs instead when given.
 */
export function bindLeadForm(form: HTMLFormElement, extra: () => Record<string, string> = () => ({}), onSuccess?: () => void) {
  const set = (name: string, value: string) => {
    const el = form.elements.namedItem(name) as HTMLInputElement | null;
    if (el) el.value = value;
  };
  set('ts', String(Date.now()));
  set('page', location.pathname);
  set('utm', campaignData());

  let widgetId: string | undefined;
  const host = form.querySelector<HTMLElement>('[data-turnstile-host]');
  const load = () => {
    if (!siteKey() || !host || widgetId !== undefined) return;
    widgetId = '';
    whenTurnstile(() => {
      widgetId = window.turnstile?.render(host, { sitekey: siteKey(), theme: 'light' });
    });
  };
  form.addEventListener('focusin', load, { once: true });
  form.addEventListener('pointerenter', load, { once: true });

  const status = form.querySelector<HTMLElement>('[data-status]');
  const say = (msg: string, state: 'ok' | 'error' | '') => {
    if (!status) return;
    status.textContent = msg;
    status.dataset.state = state;
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const btn = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (btn) btn.disabled = true;
    const msg = (key: string, fallback: string) => form.dataset[key] || fallback; // market variants translate these (data-msg-*)
    say(msg('msgSending', 'Sending…'), '');
    const payload: Record<string, string> = {};
    new FormData(form).forEach((v, k) => {
      if (typeof v !== 'string') return;
      payload[k] = payload[k] ? `${payload[k]}, ${v}` : v;
    });
    payload.consent = form.querySelector<HTMLInputElement>('input[name="consent"]')?.checked ? 'yes' : 'no';
    Object.assign(payload, extra());
    try {
      const res = await fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(payload) });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean };
      if (res.ok && body.ok) {
        // Conversion for Google Analytics (scripts/analytics.ts); ignored when analytics is off
        window.dispatchEvent(new CustomEvent('sp:track', { detail: { name: 'generate_lead', params: { form: payload.source || 'contact-form', service: payload.service || '' } } }));
        if (onSuccess) onSuccess();
        else location.assign(form.dataset.thanks ?? '/contact/thanks/');
        return;
      }
      say(res.status === 429 ? msg('msgTooMany', 'Too many attempts. Please wait a few minutes and try again.') : msg('msgFailed', 'We could not send your message. Please check the fields, or use WhatsApp or email below.'), 'error');
    } catch {
      say(msg('msgNetwork', 'Network problem. Please try again, or use WhatsApp or email below.'), 'error');
    }
    // A Turnstile token works once. Ask for a fresh one so the visitor can correct a field and try again.
    if (widgetId) window.turnstile?.reset(widgetId);
    if (btn) btn.disabled = false;
  });
}
