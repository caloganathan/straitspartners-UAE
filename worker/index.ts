import redirects from './redirects.generated.json';
import type { Env } from './env';
import { resolveRedirect, safePath, type RedirectTable } from './redirects';
import { handleLead } from './lead';
import { careersEnabled, handleApply, isDigestSlot, sendApplicationDigest } from './apply';
import { handleAuth, handleCallback } from './oauth';
import { retryFailed } from './retry';
import { isPreviewHost, withSecurityHeaders } from './security';
import { isProd, json } from './util';

const table = redirects as RedirectTable;
/** Domains that only redirect to the canonical origin. */
const ALIAS_HOSTS = new Set(['straitspartners.co', 'www.straitspartners.co']);

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    // One canonical origin: https://straitspartners.in (no www, no http). Preview hosts (workers.dev) are left alone.
    // Production Cloudflare "Always Use HTTPS" may 301 http to https on the same host before this Worker runs,
    // so http://www can be two hops at the edge. When the request reaches the Worker, host and path resolve together.
    if (isProd(env)) {
      const site = new URL(env.SITE_ORIGIN);
      // The alias .co domain, www.straitspartners.in and plain http: resolve legacy URLs (and the trailing slash) first,
      // so the visitor needs only one hop to the final page (SEO handover v2, SP-02).
      const wrongHostOrScheme = url.host === 'www.' + site.host || (url.host === site.host && url.protocol === 'http:');
      if (ALIAS_HOSTS.has(url.host) || wrongHostOrScheme) {
        const r = req.method === 'GET' || req.method === 'HEAD' ? resolveRedirect(url, table) : null;
        if (r?.status === 410) return new Response('Gone', { status: 410, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' } });
        // Location is always origin + a clean path, so a path like //host/x can never point off-site.
        const dest = safePath(r?.location ?? `${url.pathname}${url.search}`);
        const readOnly = req.method === 'GET' || req.method === 'HEAD';
        // 308 keeps the method and body for any non-GET request that still reaches the old domain.
        return new Response(null, { status: readOnly ? 301 : 308, headers: { Location: site.origin + dest, 'Cache-Control': readOnly ? 'public, max-age=3600' : 'no-store' } });
      }
    }

    // API routes (never cached, never indexed)
    if (url.pathname === '/api/lead/' || url.pathname === '/api/lead') return handleLead(req, env);
    if ((url.pathname === '/api/apply/' || url.pathname === '/api/apply') && careersEnabled(env)) return handleApply(req, env);
    if (url.pathname === '/api/auth') return handleAuth(req, env);
    if (url.pathname === '/api/callback') return handleCallback(req, env);
    if (url.pathname === '/api/health') return json({ ok: true, env: env.ENVIRONMENT });
    if (url.pathname.startsWith('/api/')) return json({ ok: false, error: 'not found' }, 404);

    // Legacy URLs: one hop, legacy parameters dropped, campaign parameters kept
    if (req.method === 'GET' || req.method === 'HEAD') {
      const r = resolveRedirect(url, table);
      if (r?.status === 410) return new Response('Gone', { status: 410, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' } });
      if (r?.location) return new Response(null, { status: 301, headers: { Location: url.origin + safePath(r.location), 'Cache-Control': 'public, max-age=3600' } });
    }

    const res = await env.ASSETS.fetch(req);
    return withSecurityHeaders(res, url.pathname, isPreviewHost(url.host, env.SITE_ORIGIN));
  },

  /** One cron, every 15 minutes: deliver queued leads. The 11:30 UTC (17:00 IST) tick sends the careers digest instead,
   *  so the two never share one invocation's subrequest budget; queued leads go out on the next tick, 15 minutes later. */
  async scheduled(event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    if (careersEnabled(env) && isDigestSlot(event.scheduledTime)) ctx.waitUntil(sendApplicationDigest(env));
    else ctx.waitUntil(retryFailed(env));
  },
} satisfies ExportedHandler<Env>;
