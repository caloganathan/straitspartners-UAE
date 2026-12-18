import { expect, test, type Page, type Route } from '@playwright/test';

/**
 * Google Analytics 4 is only active when the site is built with PUBLIC_GA_ID. These tests inject a test id into the
 * served HTML and intercept every Google request, so nothing is sent to Google.
 */
async function withTestGa(page: Page) {
  const hits: string[] = [];
  await page.route('**/www.googletagmanager.com/**', (route: Route) => {
    hits.push(route.request().url());
    return route.fulfill({ status: 200, contentType: 'text/javascript', body: '/* gtag stub */' });
  });
  await page.route(/\/$/, async (route: Route) => {
    if (route.request().resourceType() !== 'document') return route.fallback();
    const res = await route.fetch();
    let html = await res.text();
    html = html.replace('<html lang="en"', '<html lang="en" data-ga="G-TEST123456"');
    // The banner is only rendered when the build has an id: add the same markup the layout renders.
    html = html.replace(
      '</main>',
      '</main><div class="consent-banner" id="consent" role="region" aria-label="Analytics consent" hidden><p>We use Google Analytics.</p><div class="consent-actions"><button type="button" class="btn btn-primary" data-consent="granted">Accept analytics</button><button type="button" class="btn btn-ghost" data-consent="denied">Decline</button></div></div>',
    );
    return route.fulfill({ response: res, body: html, headers: { ...res.headers(), 'content-type': 'text/html; charset=utf-8' } });
  });
  return hits;
}

const dataLayer = (page: Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { dataLayer: unknown[] }).dataLayer ?? [])) as unknown[][]);

test.describe('Google Analytics 4 (consent mode)', () => {
  test('without a measurement id nothing loads from Google', async ({ page }) => {
    const calls: string[] = [];
    page.on('request', (r) => {
      if (/google(tagmanager|-analytics)/.test(r.url())) calls.push(r.url());
    });
    await page.goto('/');
    await page.waitForTimeout(2500);
    expect(calls).toEqual([]);
    await expect(page.locator('#consent')).toHaveCount(0);
  });

  test('with an id: consent denied by default, gtag loads after the page, banner appears', async ({ page }) => {
    const hits = await withTestGa(page);
    await page.goto('/');
    await expect(page.locator('#consent')).toBeVisible();
    await expect.poll(() => hits.length, { timeout: 8000 }).toBeGreaterThan(0);
    expect(hits[0]).toContain('id=G-TEST123456');
    const dl = await dataLayer(page);
    const def = dl.find((a) => a[0] === 'consent' && a[1] === 'default') as [string, string, Record<string, string>];
    expect(def[2].analytics_storage).toBe('denied');
    expect(def[2].ad_storage).toBe('denied');
  });

  test('accepting updates consent, hides the banner and remembers the choice', async ({ page }) => {
    await withTestGa(page);
    await page.goto('/');
    await page.getByRole('button', { name: 'Accept analytics' }).click();
    await expect(page.locator('#consent')).toBeHidden();
    const dl = await dataLayer(page);
    expect(dl.some((a) => a[0] === 'consent' && a[1] === 'update' && (a[2] as Record<string, string>).analytics_storage === 'granted')).toBe(true);
    await page.reload();
    await expect(page.locator('#consent')).toBeHidden();
  });

  test('contact-intent clicks are recorded as events', async ({ page }) => {
    await withTestGa(page);
    await page.goto('/');
    await page.evaluate(() => {
      // Do not leave the page when the links are clicked
      document.addEventListener('click', (e) => e.preventDefault(), { capture: false });
    });
    // UAE site: WhatsApp is the only direct contact link (no tel: or mailto:)
    await page.locator('footer a[href^="https://wa.me/"]').first().click();
    const names = (await dataLayer(page)).filter((a) => a[0] === 'event').map((a) => a[1]);
    expect(names).toContain('whatsapp_click');
  });
});
