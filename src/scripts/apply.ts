// Job application form: multipart upload to /api/apply (the Worker stores the CV in Zoho WorkDrive).
import { siteKey, whenTurnstile } from './lib/lead';

const MAX_FILE = 4 * 1024 * 1024;
// A name without an extension is allowed (some Mac files have none); the server checks the content itself.
const BAD_EXT = (n: string) => /\.[a-z0-9]{1,5}$/i.test(n) && !/\.(pdf|docx?)$/i.test(n);

for (const form of document.querySelectorAll<HTMLFormElement>('form[data-apply-form]')) {
  (form.elements.namedItem('ts') as HTMLInputElement).value = String(Date.now());
  (form.elements.namedItem('page') as HTMLInputElement).value = location.pathname;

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

  // Check files as soon as they are picked, so the applicant hears about a wrong file before filling the rest.
  for (const name of ['cv', 'cover']) {
    const input = form.elements.namedItem(name) as HTMLInputElement | null;
    input?.addEventListener('change', () => {
      const f = input.files?.[0];
      let msg = '';
      if (f && BAD_EXT(f.name)) msg = 'Please upload a PDF, DOC or DOCX file.';
      else if (f && f.size > MAX_FILE) msg = 'This file is larger than 4 MB. Please upload a smaller file.';
      input.setCustomValidity(msg);
      if (msg) input.reportValidity();
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const btn = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (btn) btn.disabled = true;
    say('Uploading your application…', '');
    const data = new FormData(form);
    data.set('consent', form.querySelector<HTMLInputElement>('input[name="consent"]')?.checked ? 'yes' : 'no');
    const cover = form.elements.namedItem('cover') as HTMLInputElement | null;
    if (!cover?.files?.length) data.delete('cover');
    try {
      const res = await fetch(form.action, { method: 'POST', headers: { Accept: 'application/json' }, body: data });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (res.ok && body.ok) {
        window.dispatchEvent(new CustomEvent('sp:track', { detail: { name: 'job_application', params: { role: String(data.get('role') ?? '') } } }));
        location.assign(form.dataset.thanks ?? '/careers/thanks/');
        return;
      }
      const msg: Record<string, string> = {
        file: 'Your CV must be a PDF, DOC or DOCX file of up to 4 MB.',
        upload: 'We could not store your CV just now. Please try again in a few minutes, or email it to connect@straitspartners.co.',
        'too many requests': 'Too many attempts. Please wait a few minutes and try again.',
      };
      // Unknown failures show a short reference so a report from an applicant points straight at the cause.
      const ref = `(ref: ${body.error ?? 'no-json'} ${res.status})`;
      msg.invalid = 'Please complete every required field: role, name, email, mobile and location.';
      msg['verification failed'] = 'The spam check expired. Please tick it again and resubmit.';
      say(msg[body.error ?? ''] ?? `We could not submit your application ${ref}. Please try again, or email your CV to connect@straitspartners.co.`, 'error');
    } catch {
      say('Network problem. Please try again, or email your CV to connect@straitspartners.co.', 'error');
    }
    if (widgetId) window.turnstile?.reset(widgetId);
    if (btn) btn.disabled = false;
  });
}
