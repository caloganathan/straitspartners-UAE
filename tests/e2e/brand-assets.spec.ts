import { expect, test } from '@playwright/test';

const PRODUCTS = ['zoho-crm', 'zoho-salesiq', 'zoho-books', 'zoho-inventory', 'zoho-expense', 'zoho-people', 'zoho-recruit', 'zoho-one', 'zoho-creator'];

test.describe('official Zoho icons and owner-requested polish (v3.3)', () => {
  test('every product card on /zoho-products/ shows the official Zoho icon', async ({ page, request }) => {
    await page.goto('/zoho-products/');
    for (const slug of PRODUCTS) {
      const img = page.locator(`a[href="/zoho-products/${slug}/"] .app-icon img`);
      await expect(img, slug).toHaveCount(1);
      const src = await img.getAttribute('src');
      expect(src, slug).toMatch(/^\/brand\/apps\/[a-z-]+\.png$/);
      expect((await request.get(src!)).status(), src!).toBe(200);
      // The icons are lazy-loaded; below the fold on a phone they are not fetched until scrolled into view.
      await img.scrollIntoViewIfNeeded();
      await expect.poll(async () => img.evaluate((e) => (e as HTMLImageElement).naturalWidth), { message: slug }).toBeGreaterThan(0);
    }
  });

  test('the hero orbit shows ten official icons that do not overlap', async ({ page, isMobile }) => {
    test.skip(isMobile, 'the orbit is hidden on phones');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForTimeout(1800);
    const discs = page.locator('.app-node-disc');
    await expect(discs).toHaveCount(10);
    const boxes = await discs.evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ l: r.left, r: r.right, t: r.top, b: r.bottom })));
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const c = boxes[j];
        expect(a.l < c.r && c.l < a.r && a.t < c.b && c.t < a.b, `icons ${i} and ${j} overlap`).toBe(false);
      }
    const srcs = await page.locator('.app-node-disc img').evaluateAll((els) => els.map((e) => e.getAttribute('src')));
    for (const s of srcs) expect(s).toMatch(/^\/brand\/apps\/[a-z-]+\.png$/);
  });

  test('footer links are not underlined until hovered', async ({ page }) => {
    await page.goto('/');
    const link = page.locator('footer .footer-list a').first();
    expect(await link.evaluate((e) => getComputedStyle(e).textDecorationLine)).toBe('none');
  });

  test('the floating WhatsApp button is an icon with an accessible name; the footer WhatsApp link is named', async ({ page }) => {
    await page.goto('/');
    const float = page.locator('a.wa-float');
    expect((await float.innerText()).trim()).toBe('');
    await expect(float).toHaveAttribute('aria-label', /WhatsApp/);
    const footerWa = page.locator('footer a[href^="https://wa.me/"]');
    // UAE: the number is WhatsApp-only, so the footer link is named as WhatsApp, not as a call link
    await expect(footerWa.first()).toHaveAccessibleName(/WhatsApp/);
  });
});
