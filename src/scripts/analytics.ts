// Google Analytics 4 with Consent Mode v2. Active only when the site is built with PUBLIC_GA_ID.
// - Loads gtag.js after the page has loaded and the browser is idle, so it never delays first paint.
// - Analytics storage starts as "denied" until the visitor accepts; Google then receives cookieless pings only.
// - Conversions: generate_lead (all forms), finder_start / finder_complete, whatsapp_click, phone_click,
//   email_click, book_call_click, zoho_signup_click.
declare global {
  interface Window {
    dataLayer: unknown[];
    gtag: (...args: unknown[]) => void;
  }
}

const id = document.documentElement.dataset.ga ?? '';
const KEY = 'sp-analytics-consent';

const stored = (): string | null => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};
const remember = (v: 'granted' | 'denied') => {
  try {
    localStorage.setItem(KEY, v);
  } catch {
    /* private mode: the choice lasts for this page only */
  }
};

export function track(name: string, params: Record<string, unknown> = {}) {
  if (id && typeof window.gtag === 'function') window.gtag('event', name, params);
}

if (/^G-[A-Z0-9]{4,}$/.test(id)) {
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    // gtag.js expects the arguments object itself
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer.push(arguments);
  };
  const choice = stored();
  window.gtag('consent', 'default', {
    analytics_storage: choice === 'granted' ? 'granted' : 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    wait_for_update: 500,
  });
  window.gtag('js', new Date());
  window.gtag('config', id, { send_page_view: true });

  const load = () => {
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    document.head.appendChild(s);
  };
  const idle = (fn: () => void) => ('requestIdleCallback' in window ? (window as unknown as { requestIdleCallback: (f: () => void, o?: object) => void }).requestIdleCallback(fn, { timeout: 4000 }) : setTimeout(fn, 1500));
  if (document.readyState === 'complete') idle(load);
  else window.addEventListener('load', () => idle(load), { once: true });

  // Consent banner (rendered in the layout only when analytics is configured)
  const banner = document.getElementById('consent');
  if (banner && !choice) banner.hidden = false;
  banner?.querySelectorAll<HTMLButtonElement>('[data-consent]').forEach((b) =>
    b.addEventListener('click', () => {
      const v = b.dataset.consent === 'granted' ? 'granted' : 'denied';
      remember(v);
      window.gtag('consent', 'update', { analytics_storage: v });
      banner.hidden = true;
    }),
  );
  document.querySelectorAll<HTMLButtonElement>('[data-consent-open]').forEach((b) =>
    b.addEventListener('click', () => {
      if (banner) banner.hidden = false;
    }),
  );

  // Contact-intent clicks, anywhere on the site
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest('a');
    if (!a) return;
    const href = a.getAttribute('href') ?? '';
    const where = { link_location: a.closest('header') ? 'header' : a.closest('footer') ? 'footer' : a.closest('.hero-ai') ? 'hero' : location.pathname };
    if (href.startsWith('https://wa.me/')) track('whatsapp_click', where);
    else if (href.startsWith('tel:')) track('phone_click', where);
    else if (href.startsWith('mailto:')) track('email_click', where);
    else if (href.includes('meet.straitspartners.co')) track('book_call_click', where);
    else if (href.includes('store.zoho.')) track('zoho_signup_click', { ...where, link_url: href.split('?')[0] });
  });

  // Events raised by the forms and the requirement finder (see scripts/lib/lead.ts and scripts/finder.ts)
  window.addEventListener('sp:track', (e) => {
    const d = (e as CustomEvent<{ name: string; params?: Record<string, unknown> }>).detail;
    if (d?.name) track(d.name, d.params ?? {});
  });
}

export {};
