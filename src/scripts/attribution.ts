// First page of the visit: landing path, external referrer and UTM parameters.
// Later pages leave this alone, so the enquiry form can report where the visit started.
const KEY = 'sp-attribution';
const UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];

try {
  if (!sessionStorage.getItem(KEY)) {
    const q = new URLSearchParams(location.search);
    const out: Record<string, string> = { landing: location.pathname };
    for (const k of UTM) {
      const v = q.get(k);
      if (v) out[k] = v.slice(0, 160);
    }
    if (document.referrer) out.referrer = document.referrer.slice(0, 300);
    sessionStorage.setItem(KEY, JSON.stringify(out));
  }
} catch {
  /* private mode: the form still sends the current page */
}
