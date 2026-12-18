/** Security and cache headers added to HTML responses (plan section 14). Static assets get theirs from public/_headers. */
const CSP = [
  "default-src 'self'",
  "script-src 'self' https://challenges.cloudflare.com https://static.cloudflareinsights.com https://www.googletagmanager.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://*.google-analytics.com https://*.googletagmanager.com",
  "font-src 'self'",
  "connect-src 'self' https://challenges.cloudflare.com https://cloudflareinsights.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com",
  'frame-src https://challenges.cloudflare.com',
  "form-action 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests',
].join('; ');

/** The CMS admin page (self-hosted Decap) talks to GitHub, so it gets its own policy. */
const CSP_ADMIN = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://api.github.com https://github.com",
  "frame-ancestors 'none'",
  "object-src 'none'",
].join('; ');

/** Any host other than the canonical production host (workers.dev previews, temporary deploys) must never be indexed. */
export function isPreviewHost(host: string, siteOrigin: string): boolean {
  try {
    return host !== new URL(siteOrigin).host;
  } catch {
    return true;
  }
}

export function withSecurityHeaders(res: Response, pathname: string, preview = false): Response {
  const out = new Response(res.body, res);
  const isHtml = (out.headers.get('Content-Type') ?? '').includes('text/html');
  out.headers.set('X-Content-Type-Options', 'nosniff');
  out.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  out.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), interest-cohort=()');
  out.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  out.headers.set('X-Frame-Options', 'DENY');
  if (isHtml) {
    out.headers.set('Content-Security-Policy', pathname.startsWith('/admin') ? CSP_ADMIN : CSP);
    if (!out.headers.has('Cache-Control')) out.headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
  }
  if (pathname.startsWith('/admin') || preview) out.headers.set('X-Robots-Tag', 'noindex, nofollow');
  // The RSS feed is for readers, not the index (SEO handoff v2, task 9). Links in it are still followed.
  else if (pathname === '/blogs/feed.xml') out.headers.set('X-Robots-Tag', 'noindex');
  return out;
}
