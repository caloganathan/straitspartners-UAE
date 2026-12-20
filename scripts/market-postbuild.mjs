// UAE market variant, post-build step: isolate Latin runs inside Arabic text on /ar/ pages.
// Without it, a parenthesised English term such as "(Zoho Authorised Partner)" or "Zoho (APIs)" reorders in RTL paragraphs.
// Wraps each Latin run in <bdi dir="ltr"> (text nodes that contain Arabic only; scripts, styles, svg, .ltr and dir="ltr" are skipped).
// Idempotent: nodes already inside <bdi> are left alone. Runs as the last step of `npm run build`.
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'node-html-parser';

const dist = path.join(process.cwd(), 'dist', 'ar');
const ARABIC = /[؀-ۿ]/;
const LATIN = /(?<![&#A-Za-z0-9])[A-Za-z][A-Za-z0-9]*(?:(?: \+ | |[.\-])[A-Za-z0-9]+)*(?![A-Za-z0-9;])/g;
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'SVG', 'BDI', 'TITLE', 'CODE', 'TEXTAREA', 'OPTION', 'NOSCRIPT']);

function skip(el) {
  for (let e = el; e && e.tagName; e = e.parentNode) {
    if (SKIP_TAGS.has(e.tagName.toUpperCase())) return true;
    const cls = e.getAttribute?.('class') ?? '';
    if (/(^|\s)ltr(\s|$)/.test(cls) || e.getAttribute?.('dir') === 'ltr') return true;
  }
  return false;
}

function walk(node, out) {
  for (const c of node.childNodes) {
    if (c.nodeType === 3) out.push(c);
    else if (c.nodeType === 1) walk(c, out);
  }
}

let files = 0;
let wrapped = 0;
function visit(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) visit(p);
    else if (e.name === "index.html") processFile(p);
  }
}
function processFile(file) {
  const root = parse(fs.readFileSync(file, 'utf8'), { comment: true, blockTextElements: { script: true, style: true, noscript: true, pre: true } });
  const body = root.querySelector('body');
  if (!body) return;
  const nodes = [];
  walk(body, nodes);
  for (const t of nodes) {
    const raw = t.rawText;
    if (!ARABIC.test(raw) || !LATIN.test(raw)) continue;
    LATIN.lastIndex = 0;
    if (skip(t.parentNode)) continue;
    const html = raw.replace(LATIN, (m) => {
      wrapped++;
      return `<bdi dir="ltr">${m}</bdi>`;
    });
    const parent = t.parentNode;
    const fresh = parse(html).childNodes;
    parent.childNodes.splice(parent.childNodes.indexOf(t), 1, ...fresh);
    for (const n of fresh) n.parentNode = parent;
  }
  fs.writeFileSync(file, root.toString());
  files++;
}
visit(dist);
console.log(`bidi-ar: ${wrapped} Latin runs isolated on ${files} Arabic pages`);
