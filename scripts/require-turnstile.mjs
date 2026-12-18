// Deploy guard: production forms are rejected by the Worker without a Turnstile token, and the widget only renders
// when the public site key was present at build time. Fail the deploy rather than ship forms that cannot submit.
import fs from 'node:fs';
import path from 'node:path';

const html = fs.readFileSync(path.join(process.cwd(), process.env.DIST_DIR || 'dist', 'contact/index.html'), 'utf8');
const m = html.match(/data-turnstile="([^"]*)"/);
if (!m || !m[1]) {
  console.error('Refusing to deploy: PUBLIC_TURNSTILE_SITE_KEY was not set when the site was built (docs/SETUP.md, step 2).');
  process.exit(1);
}
console.log('Turnstile site key present in the build.');
