import fs from 'node:fs';
import path from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

/** Social image (1200x630), generated at build time. Plain text only: pass titles through plain() first (playbook pitfall 12). */
const root = process.cwd();
const font = (w: number) => fs.readFileSync(path.join(root, `node_modules/@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-${w}-normal.woff`));
const mark = `data:image/png;base64,${fs.readFileSync(path.join(root, 'public/brand/straits-mark.png')).toString('base64')}`;

export const plain = (s: string) => s.replace(/[*_`#>]/g, '').replace(/\s+/g, ' ').trim();

export async function ogImage(title: string, eyebrow: string): Promise<Uint8Array> {
  const t = plain(title);
  const size = t.length > 70 ? 54 : t.length > 45 ? 62 : 72;
  const tree = {
    type: 'div',
    props: {
      style: {
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        width: '100%',
        height: '100%',
        boxSizing: 'border-box',
        padding: '64px 72px',
        background: 'linear-gradient(150deg, #0b2447 0%, #0a1c38 100%)',
        color: '#ffffff',
        fontFamily: 'Plus Jakarta Sans',
      },
      children: [
        {
          type: 'div',
          props: {
            style: { display: 'flex', alignItems: 'center', width: '100%' },
            children: [
              { type: 'div', props: { style: { display: 'flex', background: '#ffffff', borderRadius: 14, padding: '8px 12px' }, children: [{ type: 'img', props: { src: mark, width: 71, height: 56 } }] } },
              { type: 'div', props: { style: { display: 'flex', marginLeft: 20, fontSize: 34, fontWeight: 800 }, children: 'Straits Partners' } },
            ],
          },
        },
        {
          type: 'div',
          props: {
            style: { display: 'flex', flexDirection: 'column', width: '100%' },
            children: [
              { type: 'div', props: { style: { display: 'flex', fontSize: 26, fontWeight: 700, color: '#fba841', letterSpacing: 3, textTransform: 'uppercase', marginBottom: 18 }, children: eyebrow } },
              { type: 'div', props: { style: { display: 'flex', width: '100%', fontSize: size, fontWeight: 800, lineHeight: 1.12 }, children: t } },
            ],
          },
        },
        { type: 'div', props: { style: { display: 'flex', width: '100%', fontSize: 26, color: '#c9d6e8' }, children: 'Zoho consulting, implementation and support · Coimbatore · Pune · Kolkata · Jakarta · Tokyo' } },
      ],
    },
  };
  const svg = await satori(tree as never, {
    width: 1200,
    height: 630,
    fonts: [
      { name: 'Plus Jakarta Sans', data: font(500), weight: 500, style: 'normal' },
      { name: 'Plus Jakarta Sans', data: font(700), weight: 700, style: 'normal' },
      { name: 'Plus Jakarta Sans', data: font(800), weight: 800, style: 'normal' },
    ],
  });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}
