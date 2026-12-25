/**
 * @covers scripts/mod/band-window.ts
 */
import { describe, it, expect, vi } from 'vitest';
import { BandWindowCache } from '../mod/band-window.js';

const key = { sessionId: 'sid-1', model: 'claude-opus-5-5' };

describe('BandWindowCache', () => {
  it('reads the window once after the first response and serves repeats from the cache', async () => {
    const cache = new BandWindowCache();
    const read = vi.fn(async () => 400_000);

    await expect(cache.windowFor(key, true, read)).resolves.toBe(400_000);
    await expect(cache.windowFor(key, true, read)).resolves.toBe(400_000);
    await expect(cache.windowFor(key, true, read)).resolves.toBe(400_000);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('does not read or cache before the first measured context', async () => {
    const cache = new BandWindowCache();
    const read = vi.fn(async () => 1_000_000);

    // Before the first response the window may still be the model's full one.
    await expect(cache.windowFor(key, false, read)).resolves.toBeUndefined();
    expect(read).not.toHaveBeenCalled();

    read.mockResolvedValueOnce(400_000);
    await expect(cache.windowFor(key, true, read)).resolves.toBe(400_000);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('re-reads when the model changes', async () => {
    const cache = new BandWindowCache();
    const read = vi.fn(async () => 400_000);
    await cache.windowFor(key, true, read);

    read.mockResolvedValueOnce(200_000);
    await expect(cache.windowFor({ ...key, model: 'claude-sonnet-5' }, true, read)).resolves.toBe(200_000);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('re-reads when the session changes', async () => {
    const cache = new BandWindowCache();
    const read = vi.fn(async () => 400_000);
    await cache.windowFor(key, true, read);

    await expect(cache.windowFor({ ...key, sessionId: 'sid-2' }, true, read)).resolves.toBe(400_000);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('reset drops the cached window', async () => {
    const cache = new BandWindowCache();
    const read = vi.fn(async () => 400_000);
    await cache.windowFor(key, true, read);

    cache.reset();
    await cache.windowFor(key, true, read);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('falls back without caching when the read fails or returns nothing usable', async () => {
    const cache = new BandWindowCache();
    const failing = vi.fn(async () => undefined);
    await expect(cache.windowFor(key, true, failing)).resolves.toBeUndefined();

    const zero = vi.fn(async () => 0);
    await expect(cache.windowFor(key, true, zero)).resolves.toBeUndefined();

    // Neither failure is cached: a later successful read still lands.
    const read = vi.fn(async () => 400_000);
    await expect(cache.windowFor(key, true, read)).resolves.toBe(400_000);
    expect(read).toHaveBeenCalledTimes(1);
  });
});
