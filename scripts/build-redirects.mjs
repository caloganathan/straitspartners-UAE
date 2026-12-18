// Turns redirects/redirect-map.csv into worker/redirects.generated.json (exact 301 rows only).
// Run automatically by `npm run build` (prebuild step) and by `npm run redirects`.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const csv = fs.readFileSync(path.join(root, 'redirects/redirect-map.csv'), 'utf8').trim().split(/\r?\n/).slice(1);

function parseLine(l) {
  const out = [];
  let cur = '';
  let q = false;
  for (const ch of l) {
    if (ch === '"') q = !q;
    else if (ch === ',' && !q) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

const table = {};
let n = 0;
for (const line of csv) {
  const [src, dst, status] = parseLine(line);
  if (src.includes('*') || src.includes('ID') || dst.startsWith('(')) continue;
  if (status === '410') {
    table[src] = '#gone';
    n++;
    continue;
  }
  if (status !== '301') continue;
  if (src === dst) throw new Error(`redirect to itself: ${src}`);
  if (table[src] && table[src] !== dst) throw new Error(`conflicting redirect for ${src}`);
  table[src] = dst;
  n++;
}
// No chains: every destination must not itself be a redirect source.
for (const [s, d] of Object.entries(table)) {
  if (d === '#gone') continue;
  const bare = d.split('?')[0];
  if (table[d] || table[bare]) throw new Error(`redirect chain: ${s} -> ${d} -> ${table[d] ?? table[bare]}`);
}
fs.writeFileSync(path.join(root, 'worker/redirects.generated.json'), JSON.stringify(table, null, 0) + '\n');
console.log(`redirects: ${n} exact rules written to worker/redirects.generated.json`);
