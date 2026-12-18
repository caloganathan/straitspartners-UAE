import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { chooseHost, isChallenge } from '../scripts/live-check-host.mjs';

/** A Cloudflare challenge response: 403, `cf-mitigated: challenge`, the "Just a moment..." page. */
const challenge = () =>
  new Response('<!DOCTYPE html><html><head><title>Just a moment...</title></head></html>', {
    status: 403,
    headers: { 'cf-mitigated': 'challenge', 'content-type': 'text/html; charset=UTF-8' },
  });

/** A normal page response. */
const ok = () => new Response('<html></html>', { status: 200, headers: { 'content-type': 'text/html' } });

describe('isChallenge', () => {
  it('recognises the Cloudflare challenge header', () => {
    expect(isChallenge(challenge())).toBe(true);
  });
  it('does not treat a normal 403 as a challenge', () => {
    expect(isChallenge(new Response('forbidden', { status: 403 }))).toBe(false);
  });
  it('does not treat a 200 as a challenge', () => {
    expect(isChallenge(ok())).toBe(false);
  });
});

describe('chooseHost', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('keeps the public host when the edge does not challenge it', async () => {
    vi.mocked(fetch).mockResolvedValue(ok());
    const r = await chooseHost('https://straitspartners.in', 'https://worker.workers.dev');
    expect(r.host).toBe('https://straitspartners.in');
    expect(r.challenged).toBe(false);
  });

  it('falls back to the workers.dev host when the public host is challenged', async () => {
    vi.mocked(fetch).mockImplementation(async (input) =>
      String(input).includes('workers.dev') ? ok() : challenge(),
    );
    const r = await chooseHost('https://straitspartners.in', 'https://worker.workers.dev');
    expect(r.host).toBe('https://worker.workers.dev');
    expect(r.challenged).toBe(true);
    expect(r.fallback).toBe(true);
  });

  it('fails when both hosts are challenged', async () => {
    vi.mocked(fetch).mockResolvedValue(challenge());
    const r = await chooseHost('https://straitspartners.in', 'https://worker.workers.dev');
    expect(r.host).toBeNull();
    expect(r.fallback).toBe(true);
  });

  it('fails when the public host is challenged and no fallback is given', async () => {
    vi.mocked(fetch).mockResolvedValue(challenge());
    const r = await chooseHost('https://straitspartners.in', undefined);
    expect(r.host).toBeNull();
    expect(r.fallback).toBe(false);
  });

  it('does not treat an unreachable host as a challenge', async () => {
    vi.mocked(fetch).mockRejectedValue(new Error('fetch failed'));
    const r = await chooseHost('https://straitspartners.in', 'https://worker.workers.dev');
    expect(r.host).toBe('https://straitspartners.in');
    expect(r.challenged).toBe(false);
  });
});
