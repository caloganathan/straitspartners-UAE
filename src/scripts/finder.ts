// Requirement finder: a short, rule-based questionnaire (no AI, no tracking) that suggests a Zoho stack and the
// services around it, then lets the visitor send the plan to the team by form (CRM + email), WhatsApp, email or phone.
import { bindLeadForm } from './lib/lead';

interface Option { value: string; label: string }
interface Question { id: string; question: string; help?: string; multiple: boolean; options: Option[] }
interface Payload {
  questions: Question[];
  rules: { q: string; v: string; p: string; w: number }[];
  services: { q: string; v: string; s: string }[];
  maxResults: number;
  products: Record<string, { name: string; href: string; icon?: string; desc: string }>;
  serviceInfo: Record<string, { name: string; href: string }>;
  contact: { email: string; phone: string; tel: string; whatsapp: string };
}

const dataEl = document.getElementById('finder-data');
const root = document.querySelector<HTMLElement>('[data-finder]');

if (dataEl && root) {
  const P = JSON.parse(dataEl.textContent ?? '{}') as Payload;
  const qs = P.questions;
  const answers: Record<string, string[]> = {};
  let step = 0;

  // Pre-select from the URL, so the home page chips can start the finder with one answer filled in.
  const params = new URLSearchParams(location.search);
  for (const q of qs) {
    const v = params.get(q.id);
    if (v && q.options.some((o) => o.value === v)) answers[q.id] = [v];
  }

  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const labelOf = (q: Question, v: string) => q.options.find((o) => o.value === v)?.label ?? v;

  function results() {
    const score: Record<string, number> = {};
    const why: Record<string, Set<string>> = {};
    for (const r of P.rules) {
      if (!(answers[r.q] ?? []).includes(r.v) || !P.products[r.p]) continue;
      score[r.p] = (score[r.p] ?? 0) + r.w;
      const q = qs.find((x) => x.id === r.q);
      if (q && r.q === 'pains') (why[r.p] ??= new Set()).add(labelOf(q, r.v));
    }
    let products = Object.entries(score)
      .sort((a, b) => b[1] - a[1])
      .slice(0, P.maxResults)
      .map(([slug]) => ({ slug, why: [...(why[slug] ?? [])] }));
    if (!products.length) products = [{ slug: 'zoho-one', why: [] }];
    const services = new Set<string>(['consulting-implementation']);
    for (const s of P.services) if ((answers[s.q] ?? []).includes(s.v)) services.add(s.s);
    services.add('training-support');
    return { products, services: [...services].filter((s) => P.serviceInfo[s]) };
  }

  function summary(): string {
    const r = results();
    const lines = qs.map((q) => `${q.question} ${(answers[q.id] ?? []).map((v) => labelOf(q, v)).join(', ') || '-'}`);
    lines.push('', `Suggested Zoho apps: ${r.products.map((p) => P.products[p.slug].name).join(', ')}`);
    lines.push(`Suggested services: ${r.services.map((s) => P.serviceInfo[s].name).join(', ')}`);
    return lines.join('\n');
  }

  function focusHeading() {
    root!.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: false });
  }

  function renderIntro() {
    root!.innerHTML = `
      <p class="kicker">60 seconds · 7 questions</p>
      <h2 tabindex="-1" data-focus>Find the Zoho + AI stack that fits your business</h2>
      <p class="finder-help">Answer a few plain questions. You get a suggested set of Zoho apps and services instantly, and you decide whether to send it to our team.</p>
      <button type="button" class="btn btn-primary" data-start>Start the finder</button>`;
    root!.querySelector('[data-start]')?.addEventListener('click', () => {
      window.dispatchEvent(new CustomEvent('sp:track', { detail: { name: 'finder_start' } }));
      step = 0;
      renderQuestion();
    });
  }

  function renderQuestion() {
    const q = qs[step];
    const chosen = answers[q.id] ?? [];
    const pct = Math.round((step / qs.length) * 100);
    root!.innerHTML = `
      <div class="finder-progress" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="${qs.length}" aria-valuenow="${step}"><span style="width:${pct}%"></span></div>
      <p class="kicker">Question ${step + 1} of ${qs.length}</p>
      <form data-q novalidate>
        <fieldset>
          <legend><h2 tabindex="-1" data-focus>${esc(q.question)}</h2></legend>
          ${q.help ? `<p class="finder-help">${esc(q.help)}</p>` : ''}
          <div class="finder-opts">
            ${q.options
              .map((o) => `<label class="finder-opt"><input type="${q.multiple ? 'checkbox' : 'radio'}" name="a" value="${esc(o.value)}" ${chosen.includes(o.value) ? 'checked' : ''}><span>${esc(o.label)}</span></label>`)
              .join('')}
          </div>
        </fieldset>
        <p class="finder-error" role="alert" data-err hidden>Please choose at least one option.</p>
        <div class="finder-nav">
          ${step > 0 ? '<button type="button" class="btn btn-ghost" data-back>Back</button>' : ''}
          <button type="submit" class="btn btn-primary">${step === qs.length - 1 ? 'See my plan' : 'Next'}</button>
        </div>
      </form>`;
    focusHeading();
    const f = root!.querySelector<HTMLFormElement>('form[data-q]')!;
    const picked = () => Array.from(f.querySelectorAll<HTMLInputElement>('input:checked')).map((i) => i.value);
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!picked().length) {
        f.querySelector<HTMLElement>('[data-err]')!.hidden = false;
        return;
      }
      answers[q.id] = picked();
      step += 1;
      if (step < qs.length) renderQuestion();
      else renderResult();
    });
    root!.querySelector('[data-back]')?.addEventListener('click', () => {
      answers[q.id] = picked();
      step -= 1;
      renderQuestion();
    });
  }

  function renderResult() {
    const r = results();
    window.dispatchEvent(new CustomEvent('sp:track', { detail: { name: 'finder_complete', params: { apps: r.products.map((p) => p.slug).join(','), industry: (answers.industry ?? []).join(','), region: (answers.region ?? []).join(',') } } }));
    const text = summary();
    const wa = `${P.contact.whatsapp}?text=${encodeURIComponent(`Hello Straits Partners, here is my Zoho requirement:\n\n${text}`)}`;
    const mail = `mailto:${P.contact.email}?subject=${encodeURIComponent('Zoho requirement from the website')}&body=${encodeURIComponent(text)}`;
    const cards = r.products
      .map((p) => {
        const info = P.products[p.slug];
        const icon = info.icon ? `<span class="app-tile"><img src="${esc(info.icon)}" alt="" width="40" height="40"></span>` : '<span class="app-tile app-tile-plain" aria-hidden="true"></span>';
        const because = p.why.length ? `<small>Because: ${esc(p.why.join('; '))}</small>` : `<small>${esc(info.desc)}</small>`;
        return `<a class="finder-card" href="${esc(info.href)}">${icon}<span><strong>${esc(info.name)}</strong>${because}</span></a>`;
      })
      .join('');
    const services = r.services.map((s) => `<a class="tag" href="${esc(P.serviceInfo[s].href)}">${esc(P.serviceInfo[s].name)}</a>`).join(' ');
    root!.innerHTML = `
      <div class="finder-progress" aria-hidden="true"><span style="width:100%"></span></div>
      <p class="kicker">Your suggested plan</p>
      <h2 tabindex="-1" data-focus>Your Zoho + AI starting point</h2>
      <p class="finder-help">A starting point based on your answers, not a quote. We confirm the right editions and scope in a short call.</p>
      <div class="finder-cards">${cards}</div>
      <p class="finder-services"><strong>Services around it:</strong> ${services}</p>
      <details class="finder-summary"><summary>See your answers</summary><pre>${esc(text)}</pre></details>
      <div class="finder-send">
        <h3>Send this plan to our team</h3>
        <p class="finder-help">${P.contact.email ? `It reaches us by email at ${esc(P.contact.email)} and in our CRM.` : 'It reaches our team by email and in our CRM.'} We reply with a scoping call.</p>
        <form class="form" method="post" action="/api/lead" data-finder-form>
          <input type="hidden" name="source" value="requirement-finder">
          <input type="hidden" name="ts" value=""><input type="hidden" name="page" value=""><input type="hidden" name="utm" value="{}">
          <div class="hp" aria-hidden="true"><label>Leave this empty <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
          <div class="row row-2">
            <div class="field"><label for="fd-name">Your name <span class="req" aria-hidden="true">*</span></label><input id="fd-name" name="name" required maxlength="120" autocomplete="name"></div>
            <div class="field"><label for="fd-company">Company <span class="req" aria-hidden="true">*</span></label><input id="fd-company" name="company" required maxlength="160" autocomplete="organization"></div>
          </div>
          <div class="row row-2">
            <div class="field"><label for="fd-email">Work email <span class="req" aria-hidden="true">*</span></label><input id="fd-email" name="email" type="email" required maxlength="254" autocomplete="email"></div>
            <div class="field"><label for="fd-phone">Phone or WhatsApp</label><input id="fd-phone" name="phone" type="tel" maxlength="40" autocomplete="tel"></div>
          </div>
          <div class="field"><label for="fd-note">Anything else we should know?</label><textarea id="fd-note" name="note" maxlength="1500"></textarea></div>
          <label class="consent"><input type="checkbox" name="consent" required><span>I agree that Straits Partners may contact me about this request and store my details as described in the <a href="/privacy-policy/">privacy policy</a>.</span></label>
          <div data-turnstile-host></div>
          <div class="finder-nav"><button class="btn btn-primary" type="submit">Send my plan</button><button class="btn btn-ghost" type="button" data-restart>Start again</button></div>
          <p class="form-status" role="status" aria-live="polite" data-status></p>
        </form>
        <p class="finder-alt">Prefer a quick chat?
          <a class="btn btn-wa" href="${esc(wa)}" rel="noopener" target="_blank">Send on WhatsApp</a>
          ${P.contact.email ? `<a class="btn btn-ghost" href="${esc(mail)}">Email the plan</a>` : ''}
          ${P.contact.tel ? `<a class="btn btn-ghost" href="tel:${esc(P.contact.tel)}">Call ${esc(P.contact.phone)}</a>` : ''}
        </p>
      </div>`;
    focusHeading();
    const f = root!.querySelector<HTMLFormElement>('form[data-finder-form]')!;
    const top = r.services.find((s) => s !== 'consulting-implementation' && s !== 'training-support' && s !== 'zoho-ai') ?? 'consulting-implementation';
    bindLeadForm(
      f,
      () => {
        const note = (f.elements.namedItem('note') as HTMLTextAreaElement).value.trim();
        return { service: top, message: `Requirement finder\n\n${text}${note ? `\n\nNote from the visitor:\n${note}` : ''}` };
      },
      () => {
        root!.innerHTML = `
          <p class="kicker">Sent</p>
          <h2 tabindex="-1" data-focus>Thank you. Your plan is with our team.</h2>
          <p class="finder-help">We will reply by email to arrange a scoping call. For anything urgent, message or call us.</p>
          <p class="finder-alt"><a class="btn btn-wa" href="${esc(wa)}" rel="noopener" target="_blank">WhatsApp us</a> ${P.contact.tel ? `<a class="btn btn-ghost" href="tel:${esc(P.contact.tel)}">Call ${esc(P.contact.phone)}</a>` : ''}</p>`;
        focusHeading();
      },
    );
    root!.querySelector('[data-restart]')?.addEventListener('click', () => {
      for (const k of Object.keys(answers)) delete answers[k];
      renderIntro();
      focusHeading();
    });
  }

  if (Object.keys(answers).length) {
    step = qs.findIndex((q) => !answers[q.id]);
    if (step < 0) step = 0;
    renderQuestion();
  } else renderIntro();
}
