import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const consoleErrors = (page: Page) => {
  const errs: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errs.push(m.text());
  });
  page.on('pageerror', (e) => errs.push(String(e)));
  return errs;
};

const PAGES: [string, RegExp][] = [
  ['/', /Zoho Partner for Dubai and the UAE/],
  ['/requirement-finder/', /Zoho \+ AI stack/],
  ['/zoho-ai/', /Zoho \+ AI for the UAE and the Gulf/],
  ['/editorial-policy/', /Editorial policy/],
  ['/about/', /About Straits Partners/],
  ['/services/', /Zoho \+ AI services/],
  ['/services/data-migration/', /data migration/i],
  ['/zoho-products/', /Zoho products/],
  ['/zoho-products/zoho-books/', /Zoho Books/],
  ['/blogs/', /insights/i],
  ['/blogs/how-to-add-live-chat-to-your-website/', /Live Chat/],
  ['/contact/', /Contact Straits Partners/],
  ['/free-n8n-workflows/', /n8n/],
  ['/privacy-policy/', /Privacy policy/],
  ['/zoho-partner-uae/', /Zoho \+ AI partner in the UAE/],
  ['/ar/', /الإمارات/],
  ['/ar/services/', /خدمات Zoho/],
  ['/ar/zoho-partner-uae/', /شريك Zoho/],
  ['/ar/about/', /Straits Partners/],
  ['/ar/contact/', /Straits Partners/],
];

test.describe('core pages', () => {
  for (const [path, h1] of PAGES) {
    test(`${path} renders with one H1 and no console errors`, async ({ page }) => {
      const errs = consoleErrors(page);
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('h1')).toContainText(h1);
      await page.waitForLoadState('load');
      expect(errs, errs.join('\n')).toEqual([]);
    });
  }

  test('no horizontal scroll on any core page', async ({ page }) => {
    for (const [p] of PAGES) {
      await page.goto(p);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${p} overflows by ${overflow}px`).toBeLessThanOrEqual(1);
    }
  });

  test('404 page has a 404 status and useful links', async ({ page }) => {
    const res = await page.goto('/nope-nope/');
    expect(res?.status()).toBe(404);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Contact us' })).toBeVisible();
  });
});

test.describe('call to action system (SP-13)', () => {
  test('every core page offers Book a Consultation; mobile gets a sticky bar with WhatsApp and the form (no call or email)', async ({ page, isMobile }) => {
    for (const [p] of PAGES) {
      await page.goto(p);
      await expect(page.locator(`a[href="https://meet.straitspartners.co"]`).first(), p).toBeAttached();
    }
    await page.goto('/');
    const bar = page.locator('.mobile-cta');
    if (isMobile) {
      await expect(bar).toBeVisible();
      await expect(bar.locator('a[href^="https://wa.me/971521506786"]')).toBeVisible();
      await expect(bar.locator('a[href="/contact/"]')).toBeVisible();
      await expect(bar.locator('a[href^="tel:"], a[href^="mailto:"]')).toHaveCount(0);
    } else {
      await expect(bar).toBeHidden();
    }
  });
});

test.describe('redirects through the real Worker', () => {
  test('WordPress-style URLs resolve in one hop (new domain: no legacy table)', async ({ request }) => {
    const r1 = await request.get('/2025/10/04/zoho-one/?utm_source=li', { maxRedirects: 0 });
    expect(r1.status()).toBe(301);
    expect(r1.headers()['location']).toContain('/blogs/?utm_source=li');
    expect((await request.get('/wp-admin/', { maxRedirects: 0 })).status()).toBe(410);
    expect((await request.get('/about', { maxRedirects: 0 })).status()).toBe(301);
  });
});

test.describe('navigation', () => {
  test('desktop dropdown works by keyboard', async ({ page, isMobile }) => {
    test.skip(isMobile, 'desktop navigation only');
    await page.goto('/');
    const btn = page.getByRole('button', { name: /^Services/ });
    await btn.focus();
    await page.keyboard.press('Enter');
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('link', { name: /Data migration/ }).first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
  });

  test('mobile menu opens and links work', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'mobile navigation only');
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Menu' });
    await toggle.click();
    await expect(page.locator('#mobile-nav')).toBeVisible();
    await page.locator('#mobile-nav').getByRole('link', { name: 'About' }).click();
    await expect(page).toHaveURL(/\/about\/$/);
  });

  test('skip link moves focus to main content', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main$/);
  });
});

test.describe('motion and brand', () => {
  test('reduced motion turns off animations and keeps the H1 visible', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const h1 = page.locator('h1');
    await expect(h1).toBeVisible();
    expect(await h1.evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
    expect(await page.locator('.rise').first().evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
  });

  test('the H1 never fades: opacity stays 1 so it is the LCP element', async ({ page }) => {
    await page.goto('/');
    expect(await page.locator('h1').evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
  });

  test('brand assets, favicons, sitemap, robots and llms.txt are served', async ({ request }) => {
    for (const p of ['/brand/straits-mark.png', '/brand/icon-512.png', '/favicon-32.png', '/apple-touch-icon.png', '/fonts/inter-latin-wght.woff2', '/robots.txt', '/sitemap.xml', '/llms.txt', '/blogs/feed.xml', '/og/index.png', '/images/blog/how-to-add-live-chat-to-your-website.webp']) {
      const res = await request.get(p);
      expect(res.status(), p).toBe(200);
    }
  });

  test('security headers are present on HTML', async ({ request }) => {
    const res = await request.get('/');
    expect(res.headers()['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers()['x-frame-options']).toBe('DENY');
  });
});

test.describe('Zoho + AI landing page', () => {
  test('all three official partner badges are shown, never larger than the logo', async ({ page, isMobile }) => {
    test.skip(isMobile, 'desktop first screen');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    for (const name of ['Zoho Authorized Partner', 'Zoho Finance Premium Partner', 'Zoho Creator Registered Partner']) {
      const img = page.locator('.proof-bar').getByRole('img', { name });
      await expect(img).toBeVisible();
      const box = await img.boundingBox();
      // never larger than the site logo (Zoho partner branding guidelines)
      const logo = await page.locator('.brand img').boundingBox();
      expect(box!.height).toBeLessThanOrEqual(logo!.height);
    }
  });

  test('WhatsApp and social links point to the right places; no call or email links (WhatsApp-only number, form-only inbox)', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('a.wa-float')).toHaveAttribute('href', /^https:\/\/wa\.me\/971521506786/);
    await expect(page.locator('footer a[href^="https://wa.me/971521506786"]').first()).toBeVisible();
    await expect(page.locator('a[href^="tel:"], a[href^="mailto:"]')).toHaveCount(0);
    for (const url of ['https://www.linkedin.com/company/straitspartners/', 'https://www.instagram.com/zoho_sp/', 'https://www.facebook.com/straitspartners/', 'https://x.com/Straitspartners/']) {
      await expect(page.locator('footer .social a[href="' + url + '"]')).toHaveCount(1);
    }
    const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').first().textContent()) ?? '{}');
    const org = ld['@graph'].find((n: { '@type': string[] }) => [].concat(n['@type'] as never).includes('Organization' as never));
    expect(org.sameAs).toContain('https://www.linkedin.com/company/straitspartners/');
  });

  test('the hero animation pauses for reduced motion and the orbit labels stay readable', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('.hero-ai h1')).toBeVisible();
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });
});

test.describe('requirement finder', () => {
  test('walks through the questions, suggests a plan and sends it', async ({ page }) => {
    await page.route('**/api/lead', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, queued: false }) }));
    await page.goto('/requirement-finder/');
    await page.getByRole('button', { name: 'Start the finder' }).click();
    // a question cannot be skipped
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByRole('alert')).toContainText(/choose at least one/i);
    const answer = async (labels: string[], next = 'Next') => {
      for (const l of labels) await page.getByText(l, { exact: true }).click();
      await page.getByRole('button', { name: next }).click();
    };
    await answer(['Trading and distribution']);
    await answer(['11 to 50']);
    await answer(['Invoicing, VAT or bookkeeping takes too long', 'Stock records do not match the warehouse']);
    await answer(['Another accounting package']);
    await answer(['AI inside Zoho: Zia suggestions, summaries and alerts']);
    await answer(['In 1 to 3 months']);
    await answer(['UAE'], 'See my plan');
    await expect(page.getByRole('heading', { name: /starting point/ })).toBeVisible();
    await expect(page.locator('.finder-card').first()).toContainText(/Zoho (Books|Inventory)/);
    const wa = await page.getByRole('link', { name: 'Send on WhatsApp' }).getAttribute('href');
    expect(wa).toMatch(/^https:\/\/wa\.me\/971521506786\?text=/);
    expect(decodeURIComponent(wa!.split('text=')[1])).toContain('Zoho Books');
    await expect(page.getByRole('link', { name: 'Email the plan' })).toHaveCount(0); // the inbox is never published on the UAE site
    await page.getByLabel(/Your name/).fill('Asha Raman');
    await page.getByLabel(/Company/).fill('Example Traders');
    await page.getByLabel(/Work email/).fill('asha@example.org');
    await page.getByRole('checkbox').check();
    const [req] = await Promise.all([page.waitForRequest('**/api/lead'), page.getByRole('button', { name: 'Send my plan' }).click()]);
    const body = JSON.parse(req.postData() ?? '{}');
    expect(body.source).toBe('requirement-finder');
    expect(body.service).toBe('data-migration');
    expect(body.message).toContain('Suggested Zoho apps');
    await expect(page.getByRole('heading', { name: /Your plan is with our team/ })).toBeVisible();
  });

  test('an industry link from the home page pre-fills the first answer', async ({ page }) => {
    await page.goto('/requirement-finder/?industry=retail');
    await expect(page.getByRole('heading', { name: /How many people/ })).toBeVisible();
  });
});

test.describe('forms', () => {
  test('contact form validates, then submits and lands on the thank-you page', async ({ page }) => {
    await page.route('**/api/lead', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, queued: false }) }));
    await page.goto('/contact/');
    await page.getByRole('button', { name: 'Send enquiry' }).click();
    await expect(page).toHaveURL(/\/contact\/$/); // native validation blocks an empty form
    await page.locator('#contact-name').fill('Asha Raman');
    await page.locator('#contact-company').fill('Example Traders');
    await page.locator('#contact-email').fill('asha@example.org');
    await page.locator('#contact-country').selectOption('uae');
    await page.locator('#contact-companySize').selectOption('20-50');
    await page.locator('#contact-products').selectOption(['zoho-books', 'zoho-crm']);
    await page.locator('#contact-currentSystem').selectOption('quickbooks');
    await page.locator('#contact-timeline').selectOption('quarter');
    await page.getByLabel(/What do you need help with/).selectOption('data-migration');
    await page.getByLabel(/A few words/).fill('We want to move from QuickBooks to Zoho Books.');
    await page.getByRole('checkbox').check();
    const [req] = await Promise.all([page.waitForRequest('**/api/lead'), page.getByRole('button', { name: 'Send enquiry' }).click()]);
    const body = JSON.parse(req.postData() ?? '{}');
    expect(body.consent).toBe('yes');
    expect(body.service).toBe('data-migration');
    expect(body.page).toBe('/contact/');
    expect(body.country).toBe('uae');
    expect(body.products).toContain('zoho-books');
    expect(JSON.parse(body.utm).landing).toBe('/contact/');
    await expect(page).toHaveURL(/\/contact\/thanks\/$/);
  });

  test('a service link preselects the service on the contact form', async ({ page }) => {
    await page.goto('/contact/?service=zoho-development');
    await expect(page.getByLabel(/What do you need help with/)).toHaveValue('zoho-development');
  });

  test('a server error shows a clear message and re-enables the button', async ({ page }) => {
    await page.route('**/api/lead', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ ok: false }) }));
    await page.goto('/contact/');
    await page.locator('#contact-name').fill('Asha Raman');
    await page.locator('#contact-company').fill('Example Traders');
    await page.locator('#contact-email').fill('asha@example.org');
    await page.locator('#contact-country').selectOption('uae');
    await page.locator('#contact-companySize').selectOption('1-19');
    await page.locator('#contact-products').selectOption('zoho-one');
    await page.locator('#contact-currentSystem').selectOption('spreadsheets');
    await page.locator('#contact-timeline').selectOption('exploring');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Send enquiry' }).click();
    await expect(page.locator('[data-status]')).toContainText(/could not send/i);
    await expect(page.getByRole('button', { name: 'Send enquiry' })).toBeEnabled();
  });

  test('the honeypot field is hidden from people', async ({ page }) => {
    await page.goto('/contact/');
    const box = await page.locator('.hp').boundingBox();
    expect(box!.x + box!.width).toBeLessThan(0);
  });

  test('the consent checkbox sits in the form flow, not as a floating card (F-01)', async ({ page }) => {
    await page.goto('/contact/');
    const consent = page.locator('form label.consent');
    await expect(consent).toBeVisible();
    expect(await consent.evaluate((e) => getComputedStyle(e).position)).toBe('static');
    const consentBox = (await consent.boundingBox())!;
    const messageBox = (await page.locator('#contact-message').boundingBox())!;
    expect(consentBox.y).toBeGreaterThanOrEqual(messageBox.y + messageBox.height);
  });
});

test.describe('accessibility (axe, WCAG 2.2 AA)', () => {
  for (const [path] of PAGES) {
    test(`${path} has no serious or critical violations`, async ({ page }) => {
      await page.goto(path);
      await page.waitForTimeout(1200); // let entrance animations finish before measuring contrast
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    });
  }
});
