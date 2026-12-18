import { expect, test } from '@playwright/test';

test.describe('home hero (UAE)', () => {
  test('the hero states one outcome, the partner proof and two actions (owner choice A, 16 Oct 2026)', async ({ page }) => {
    await page.goto('/');
    const hero = page.locator('.hero-ai');
    await expect(hero.locator('h1')).toHaveText('Zoho Partner for Dubai and the UAE, Zoho + AI done right.');
    await expect(hero.locator('a[href="/ar/"][hreflang="ar"]')).toBeVisible();
    await expect(hero.locator('.proof-strip')).toContainText('Zoho Authorised Partner');
    await expect(hero.locator('.proof-strip')).toContainText('Zoho Finance Premium Partner');
    await expect(hero.locator('a', { hasText: 'Book a Consultation' })).toHaveAttribute('href', 'https://meet.straitspartners.co');
    await expect(hero.locator('a', { hasText: 'Explore Services' })).toHaveAttribute('href', '/services/');
    // Owner brief 16 Oct 2026: the founder line in the hero is replaced by the in-house delivery team panel
    await expect(hero.locator('.hero-cred')).toHaveCount(0);
    await expect(hero.locator('.hero-team-roles li')).toHaveText([/Technical/, /Financial/, /Functional/]);
    await expect(hero.locator('.hero-team-note')).toContainText('All internal consultants');
  });
});
