// Fails if the repository contains secrets, personal data exports or licence keys (plan sections 14 and 16.1).
// Scans tracked files (git ls-files) plus any untracked, non-ignored files. Run: npm run test:secrets
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const files = execSync('git ls-files --cached --others --exclude-standard', { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  .split('\n')
  .filter(Boolean);

const BAD_NAMES = [/\.(sql|sqlite|db|tar|tgz|gz|zip|bak|pem|key|p12|pfx)$/i, /^\.env(\..*)?$/, /(^|\/)\.dev\.vars$/, /wp-config\.php$/i, /id_rsa/];
const ALLOW_NAMES = [/^\.env\.example$/, /\.dev\.vars\.example$/, /^worker\/migrations\/[\w-]+\.sql$/];
const PATTERNS = [
  [/-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/, 'private key'],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}\b/, 'GitHub token'],
  [/\bgithub_pat_[A-Za-z0-9_]{40,}\b/, 'GitHub fine-grained token'],
  [/\bsk-[A-Za-z0-9]{32,}\b/, 'API secret key (sk-)'],
  [/\bsk-ant-[A-Za-z0-9_-]{20,}\b/, 'Anthropic key'],
  [/\bxox[abprs]-[A-Za-z0-9-]{20,}\b/, 'Slack token'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'AWS access key'],
  [/\b1000\.[a-f0-9]{32}\.[a-f0-9]{32}\b/, 'Zoho refresh/access token'],
  [/\b0x4[A-Za-z0-9_-]{20,}\b.*turnstile/i, 'Turnstile secret'],
  [/(?:client_secret|refresh_token|api[_-]?key|password|passwd)["']?\s*[:=]\s*["'][A-Za-z0-9_\-./+=]{16,}["']/i, 'credential assignment (quoted literal)'],
  [/elementor[-_ ]?pro.{0,40}(?:license|key)\s*[:=]\s*["']?[A-Za-z0-9-]{16,}/i, 'Elementor licence key'],
];
// Personal data: e-mail addresses other than the company mailbox and obvious examples.
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const EMAIL_OK = /^([^@]+@straitspartners\.co|connect@straitspartners\.in|[^@]+@(example\.(com|org)|n8n\.example)|noreply@anthropic\.com|git@github\.com|[^@]+@(zoho[a-z]*\.com))$/i;
const SKIP_DIRS = /^(node_modules|dist|\.astro|\.wrangler|\.lighthouseci|test-results|playwright-report|public\/images|public\/fonts)\//;
const SKIP_EMAIL_FILES = /(^|\/)(package-lock\.json|README\.md|CHANGELOG)/;

let problems = 0;
const bad = (f, m) => {
  problems++;
  console.log(`PROBLEM ${f}: ${m}`);
};

for (const f of files) {
  if (SKIP_DIRS.test(f)) continue;
  if (BAD_NAMES.some((re) => re.test(f)) && !ALLOW_NAMES.some((re) => re.test(f))) {
    bad(f, 'file type must never be committed (data dump, archive, key or env file)');
    continue;
  }
  const full = path.join(root, f);
  let stat;
  try {
    stat = fs.statSync(full);
  } catch {
    continue;
  }
  if (!stat.isFile() || stat.size > 2_000_000) continue;
  const isTest = /^tests\//.test(f); // dummy values in unit tests are not secrets
  if (/\.(png|jpe?g|webp|woff2?|ico|gif|pdf)$/i.test(f)) continue;
  const text = fs.readFileSync(full, 'utf8');
  for (const [re, label] of PATTERNS) {
    if (isTest && /credential assignment/.test(label)) continue;
    const m = text.match(re);
    if (m && !/scan-secrets\.mjs$/.test(f)) bad(f, `${label}: ${m[0].slice(0, 40)}...`);
  }
  if (!SKIP_EMAIL_FILES.test(f) && !/scan-secrets\.mjs$/.test(f)) {
    for (const m of text.matchAll(EMAIL)) if (!EMAIL_OK.test(m[0])) bad(f, `personal e-mail address in repository: ${m[0]}`);
  }
}
console.log(`${files.length} files scanned, ${problems} problems`);
process.exit(problems ? 1 : 0);
