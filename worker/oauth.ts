import type { Env } from './env';

/**
 * GitHub OAuth for Decap CMS (the "external OAuth provider" protocol).
 * /api/auth      -> redirects to GitHub (state stored in a short-lived cookie)
 * /api/callback  -> exchanges the code, then hands the token to the CMS window with postMessage.
 * The token only works for GitHub users who have access to the repository, so access is controlled by GitHub itself.
 * /admin/ is additionally protected by Cloudflare Access (docs/SETUP.md).
 */
const SCOPE = 'repo,user';

function randomState(): string {
  const a = new Uint8Array(16);
  crypto.getRandomValues(a);
  return [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function handleAuth(req: Request, env: Env): Promise<Response> {
  const origin = env.SITE_ORIGIN || new URL(req.url).origin;
  const state = randomState();
  const url = new URL('https://github.com/login/oauth/authorize');
  url.searchParams.set('client_id', env.GITHUB_OAUTH_CLIENT_ID);
  url.searchParams.set('redirect_uri', `${origin}/api/callback`);
  url.searchParams.set('scope', SCOPE);
  url.searchParams.set('state', state);
  return new Response(null, {
    status: 302,
    headers: { Location: url.toString(), 'Set-Cookie': `sp_oauth=${state}; HttpOnly; Secure; SameSite=Lax; Path=/api; Max-Age=600`, 'Cache-Control': 'no-store' },
  });
}

/** JSON for an inline script: "<" is escaped so a value can never close the script element. */
const safeJson = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c');

function page(origin: string, status: 'success' | 'error', payload: Record<string, string>, nonce: string): Response {
  const msg = `authorization:github:${status}:${JSON.stringify(payload)}`;
  const html = `<!doctype html><meta charset="utf-8"><title>Authorising</title><p>Authorising, please wait.</p>
<script nonce="${nonce}">
(function () {
  var origin = ${safeJson(origin)};
  var message = ${safeJson(msg)};
  function receive(e) {
    if (e.origin !== origin) return;
    window.opener.postMessage(message, e.origin);
    window.removeEventListener('message', receive, false);
    window.close();
  }
  window.addEventListener('message', receive, false);
  window.opener.postMessage('authorizing:github', origin);
})();
</script>`;
  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; base-uri 'none'`,
      'Set-Cookie': 'sp_oauth=; HttpOnly; Secure; SameSite=Lax; Path=/api; Max-Age=0',
    },
  });
}

export async function handleCallback(req: Request, env: Env): Promise<Response> {
  const origin = env.SITE_ORIGIN || new URL(req.url).origin;
  const nonce = randomState();
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const cookie = /(?:^|;\s*)sp_oauth=([a-f0-9]+)/.exec(req.headers.get('Cookie') ?? '')?.[1];
  if (!code || !state || !cookie || state !== cookie) return page(origin, 'error', { message: 'invalid state' }, nonce);
  const res = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ client_id: env.GITHUB_OAUTH_CLIENT_ID, client_secret: env.GITHUB_OAUTH_CLIENT_SECRET, code, redirect_uri: `${origin}/api/callback` }),
  });
  const data = (await res.json()) as { access_token?: string; error?: string };
  if (!data.access_token) return page(origin, 'error', { message: data.error ?? 'no token' }, nonce);
  return page(origin, 'success', { token: data.access_token, provider: 'github' }, nonce);
}
