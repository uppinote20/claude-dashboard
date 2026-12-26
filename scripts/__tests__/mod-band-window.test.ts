/**
 * @covers scripts/mod/band-window.ts
 */
import { afterEach, describe, it, expect, vi } from 'vitest';
import { BandWindowCache } from '../mod/band-window.js';

const key = { sessionId: 'sid-1', model: 'claude-opus-5-5' };

describe('BandWindowCache', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('reads the window once after the first response and serves repeats from the cache', async () => {
    const cache = new BandWindowCache();
    const read = vi.fn(async () => 400_000);

    await expect(cache.windowFor(key, true, read)).resolves.toBe(400_000);
    await expect(cache.windowFor(key, true, read)).resolves.toBe(400_000);
    await expect(cache.windowFor(key, true, read)).resolves.toBe(400_000);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('uses but does not keep a window read before the first response', async () => {
    const cache = new BandWindowCache();
    const read = vi.fn(async () => 400_000);

    // A resumed session reports the model's full window until its first response.
    read.mockResolvedValueOnce(1_000_000);
    await expect(cache.windowFor(key, false, read)).resolves.toBe(1_000_000);

    await expect(cache.windowFor(key, true, read)).resolves.toBe(400_000);
    await expect(cache.windowFor(key, true, read)).resolves.toBe(400_000);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('picks up a window changed mid-session once the cached one expires', async () => {
    vi.useFakeTimers();
    const cache = new BandWindowCache();
    const read = vi.fn(async () => 400_000);
    await cache.windowFor(key, true, read);

    read.mockResolvedValue(200_000);
    vi.advanceTimersByTime(49_999);
    await expect(cache.windowFor(key, true, read)).resolves.toBe(400_000);
    vi.advanceTimersByTime(1);
    await expect(cache.windowFor(key, true, read)).resolves.toBe(200_000);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('keeps an expired window when the re-read fails, and retries on the next call', async () => {
    vi.useFakeTimers();
    const cache = new BandWindowCache();
    await cache.windowFor(key, true, async () => 400_000);
    vi.advanceTimersByTime(50_000);

    await expect(cache.windowFor(key, true, async () => undefined)).resolves.toBe(400_000);
    await expect(cache.windowFor(key, true, async () => 200_000)).resolves.toBe(200_000);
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
