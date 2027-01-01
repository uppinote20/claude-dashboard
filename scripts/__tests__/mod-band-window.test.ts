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

  function settledCache(): BandWindowCache {
    const cache = new BandWindowCache();
    cache.onEvent({ type: 'turn.step' });
    return cache;
  }

  it('reads the window once after the first response and serves repeats from the cache', async () => {
    const cache = settledCache();
    const read = vi.fn(async () => 400_000);

    await expect(cache.windowFor(key, read)).resolves.toBe(400_000);
    await expect(cache.windowFor(key, read)).resolves.toBe(400_000);
    await expect(cache.windowFor(key, read)).resolves.toBe(400_000);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('uses but does not keep a window read before the first response', async () => {
    const cache = new BandWindowCache();
    const read = vi.fn(async () => 400_000);

    // A resumed session reports the model's full window until its first response.
    read.mockResolvedValueOnce(1_000_000);
    await expect(cache.windowFor(key, read)).resolves.toBe(1_000_000);

    cache.onEvent({ type: 'turn.step' });
    await expect(cache.windowFor(key, read)).resolves.toBe(400_000);
    await expect(cache.windowFor(key, read)).resolves.toBe(400_000);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('settles only after a main-loop turn.step, not on session.measure or subagent steps, and clears on session switch', async () => {
    const cache = new BandWindowCache();
    const read = vi.fn(async () => 1_000_000);

    expect(cache.isSettled).toBe(false);

    // session.measure does not settle (resumed sessions fire it before the first response).
    cache.onEvent({ type: 'session.measure' });
    expect(cache.isSettled).toBe(false);
    await expect(cache.windowFor(key, read)).resolves.toBe(1_000_000);

    // A subagent turn.step carries agentId and must not settle the main session's window.
    cache.onEvent({ type: 'turn.step', agentId: 'subagent-1' });
    expect(cache.isSettled).toBe(false);
    await expect(cache.windowFor(key, read)).resolves.toBe(1_000_000);
    expect(read).toHaveBeenCalledTimes(2);

    // The main loop's first turn.step settles the window and enables caching.
    cache.onEvent({ type: 'turn.step' });
    expect(cache.isSettled).toBe(true);
    read.mockResolvedValue(400_000);
    await expect(cache.windowFor(key, read)).resolves.toBe(400_000);
    await expect(cache.windowFor(key, read)).resolves.toBe(400_000);
    expect(read).toHaveBeenCalledTimes(3);

    // Switching sessions clears both settlement state and the cached window.
    cache.onEvent({ type: 'session.switch' });
    expect(cache.isSettled).toBe(false);

    const nextKey = { sessionId: 'sid-2', model: 'claude-opus-5-5' };
    read.mockResolvedValueOnce(1_000_000);
    await expect(cache.windowFor(nextKey, read)).resolves.toBe(1_000_000);
    // Still unsettled on the new session, so the next call re-reads instead of using the 1M figure.
    read.mockResolvedValueOnce(400_000);
    await expect(cache.windowFor(nextKey, read)).resolves.toBe(400_000);
    expect(read).toHaveBeenCalledTimes(5);
  });

  it('picks up a window changed mid-session once the cached one expires', async () => {
    vi.useFakeTimers();
    const cache = settledCache();
    const read = vi.fn(async () => 400_000);
    await cache.windowFor(key, read);

    read.mockResolvedValue(200_000);
    vi.advanceTimersByTime(49_999);
    await expect(cache.windowFor(key, read)).resolves.toBe(400_000);
    vi.advanceTimersByTime(1);
    await expect(cache.windowFor(key, read)).resolves.toBe(200_000);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('keeps an expired window when the re-read fails, and retries on the next call', async () => {
    vi.useFakeTimers();
    const cache = settledCache();
    await cache.windowFor(key, async () => 400_000);
    vi.advanceTimersByTime(50_000);

    await expect(cache.windowFor(key, async () => undefined)).resolves.toBe(400_000);
    await expect(cache.windowFor(key, async () => 200_000)).resolves.toBe(200_000);
  });

  it('re-reads when the model changes', async () => {
    const cache = settledCache();
    const read = vi.fn(async () => 400_000);
    await cache.windowFor(key, read);

    read.mockResolvedValueOnce(200_000);
    await expect(cache.windowFor({ ...key, model: 'claude-sonnet-5' }, read)).resolves.toBe(200_000);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('re-reads when the session changes', async () => {
    const cache = settledCache();
    const read = vi.fn(async () => 400_000);
    await cache.windowFor(key, read);

    await expect(cache.windowFor({ ...key, sessionId: 'sid-2' }, read)).resolves.toBe(400_000);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('reset drops the cached window and settlement state', async () => {
    const cache = settledCache();
    const read = vi.fn(async () => 400_000);
    await cache.windowFor(key, read);

    cache.reset();
    expect(cache.isSettled).toBe(false);
    await cache.windowFor(key, read);
    await cache.windowFor(key, read);
    expect(read).toHaveBeenCalledTimes(3);
  });

  it('falls back without caching when the read fails or returns nothing usable', async () => {
    const cache = settledCache();
    const failing = vi.fn(async () => undefined);
    await expect(cache.windowFor(key, failing)).resolves.toBeUndefined();

    const zero = vi.fn(async () => 0);
    await expect(cache.windowFor(key, zero)).resolves.toBeUndefined();

    // Neither failure is cached: a later successful read still lands.
    const read = vi.fn(async () => 400_000);
    await expect(cache.windowFor(key, read)).resolves.toBe(400_000);
    expect(read).toHaveBeenCalledTimes(1);
  });
});
