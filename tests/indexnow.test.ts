import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pathsFor } from '../scripts/indexnow.mjs';

describe('IndexNow', () => {
  it('has one key file whose body is exactly the key', () => {
    const keys = fs.readdirSync('public').filter((f) => /^[a-f0-9]{32}\.txt$/.test(f));
    expect(keys).toHaveLength(1);
    expect(fs.readFileSync(`public/${keys[0]}`, 'utf8')).toBe(keys[0].replace('.txt', ''));
  });
  it('maps a content entry to its page and hub', () => {
    expect(pathsFor(['src/content/products/zoho-crm.md'])).toEqual(['/zoho-products/zoho-crm/', '/zoho-products/']);
  });
  it('submits the whole sitemap when a page, Arabic page or shared file changes', () => {
    for (const f of ['src/pages/about.astro', 'src/pages/ar/index.astro', 'src/lib/site.ts']) expect(pathsFor(['src/content/products/zoho-crm.md', f])).toBeNull();
  });
});
