// Generates a branded 1200x450 cover (webp) for every article: public/images/blog/<cover>.webp
// Original WordPress covers contained Zoho's logotype and cropped text, so they are not reused (docs/REVIEW.md C5).
// Run: node scripts/build-covers.mjs   (output is committed; re-run when a title changes)
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import satori from 'satori';
import sharp from 'sharp';

const root = process.cwd();
const dir = path.join(root, 'src/content/articles');
const out = path.join(root, 'public/images/blog');
fs.mkdirSync(out, { recursive: true });
const font = (w) => fs.readFileSync(path.join(root, `node_modules/@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-${w}-normal.woff`));
const mark = `data:image/png;base64,${fs.readFileSync(path.join(root, 'public/brand/straits-mark.png')).toString('base64')}`;
const accents = ['#1d6db7', '#fba841', '#0d9549', '#e52326'];

let i = 0;
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md'))) {
  const { data } = matter(fs.readFileSync(path.join(dir, f), 'utf8'));
  const title = String(data.title).replace(/[*_`#>]/g, '');
  const tag = (data.tags?.[0] ?? 'Zoho').toString().toUpperCase();
  const accent = accents[i++ % accents.length];
  const size = title.length > 80 ? 40 : title.length > 55 ? 46 : 54;
  const tree = {
    type: 'div',
    props: {
      style: { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: '100%', height: '100%', boxSizing: 'border-box', padding: '44px 56px', background: 'linear-gradient(150deg, #0b2447 0%, #0a1c38 100%)', color: '#fff', fontFamily: 'Plus Jakarta Sans' },
      children: [
        { type: 'div', props: { style: { display: 'flex', alignItems: 'center', width: '100%' }, children: [
          { type: 'div', props: { style: { display: 'flex', width: 14, height: 14, borderRadius: 7, background: accent, marginRight: 14 } } },
          { type: 'div', props: { style: { display: 'flex', fontSize: 22, fontWeight: 700, letterSpacing: 3, color: '#fba841' }, children: tag } },
        ] } },
        { type: 'div', props: { style: { display: 'flex', width: '100%', fontSize: size, fontWeight: 800, lineHeight: 1.14 }, children: title } },
        { type: 'div', props: { style: { display: 'flex', alignItems: 'center', width: '100%' }, children: [
          { type: 'div', props: { style: { display: 'flex', background: '#fff', borderRadius: 10, padding: '6px 9px' }, children: [{ type: 'img', props: { src: mark, width: 47, height: 37 } }] } },
          { type: 'div', props: { style: { display: 'flex', marginLeft: 14, fontSize: 24, fontWeight: 700 }, children: 'Straits Partners' } },
        ] } },
      ],
    },
  };
  const svg = await satori(tree, { width: 1200, height: 450, fonts: [{ name: 'Plus Jakarta Sans', data: font(500), weight: 500, style: 'normal' }, { name: 'Plus Jakarta Sans', data: font(700), weight: 700, style: 'normal' }, { name: 'Plus Jakarta Sans', data: font(800), weight: 800, style: 'normal' }] });
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  await sharp(png).webp({ quality: 82 }).toFile(path.join(out, `${data.cover ?? path.basename(f, '.md')}.webp`));
}
console.log(`covers: ${i} written to public/images/blog`);
