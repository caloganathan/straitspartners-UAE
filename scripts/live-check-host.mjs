// Picks the host the nightly live checks should run against.
//
// Why this exists: the straitspartners.in zone answers Cloudflare's managed challenge
// (403, `cf-mitigated: challenge`) to GitHub Actions runner IPs, so the public host cannot
// be asserted from CI. The Worker's own workers.dev host is not challenged and serves the
// same active deployment, so the checks run there instead.
//
// The public host stays the first choice: it is the host real visitors and crawlers use.
// It is only dropped when the edge answered with a challenge, which is never the app's fault.
//   node scripts/live-check-host.mjs https://straitspartners.in https://straitspartners-web.straits-partners.workers.dev
// Prints the host to use on stdout; prints the reason on stderr.
import { pathToFileURL } from 'node:url';

/** True when the response is Cloudflare's challenge page rather than the site. */
export function isChallenge(res) {
  if (res.status !== 403) return false;
  return (res.headers.get('cf-mitigated') ?? '').includes('challenge');
}

/** Whether the host answers a normal page request with a Cloudflare challenge. */
export async function isChallenged(host, path = '/about/') {
  try {
    const res = await fetch(`${host}${path}`, { redirect: 'manual', headers: { 'User-Agent': 'straitspartners-redirect-test' } });
    await res.arrayBuffer().catch(() => {});
    return isChallenge(res);
  } catch {
    // A host that cannot be reached at all is not a challenge: let the live check report it.
    return false;
  }
}

/**
 * Returns the host to run the live checks against.
 * publicHost is preferred; fallbackHost is used only when publicHost is challenged.
 */
export async function chooseHost(publicHost, fallbackHost) {
  if (!publicHost) throw new Error('no public host given');
  if (!(await isChallenged(publicHost))) return { host: publicHost, challenged: false, fallback: false };
  if (!fallbackHost) return { host: null, challenged: true, fallback: false };
  if (await isChallenged(fallbackHost)) return { host: null, challenged: true, fallback: true };
  return { host: fallbackHost, challenged: true, fallback: true };
}

async function main() {
  const [publicHost, fallbackHost] = process.argv.slice(2);
  if (!publicHost) {
    console.error('usage: node scripts/live-check-host.mjs <public-host> [fallback-host]');
    process.exit(2);
  }
  const { host, challenged, fallback } = await chooseHost(publicHost, fallbackHost);
  if (!host) {
    console.error(`FAIL ${publicHost} answered with a Cloudflare challenge${fallback ? ` and so did ${fallbackHost}` : ' and no fallback host was given'}`);
    process.exit(1);
  }
  if (challenged) console.error(`NOTE ${publicHost} answered with a Cloudflare challenge; using ${host} instead`);
  console.log(host);
}

// Only run the CLI when this file is the entry point, so the helpers can be imported by tests.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
