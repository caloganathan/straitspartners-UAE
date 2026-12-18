// @ts-check
import { defineConfig } from 'astro/config';

// Static build. One Cloudflare Worker (worker/index.ts) serves it and handles redirects and /api routes.
export default defineConfig({
  site: 'https://straitspartners.in',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  compressHTML: true,
  prefetch: false,
  devToolbar: { enabled: false },
  vite: {
    build: { assetsInlineLimit: 0 },
  },
});
