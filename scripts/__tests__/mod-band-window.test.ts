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

  it('keeps a window only after a main-loop turn.step, not after session.measure or a subagent step', async () => {
    const cache = new BandWindowCache();
    // A resumed session reports the model's full window until its first response.
    const read = vi.fn(async () => 1_000_000);

    cache.onEvent({ type: 'session.measure' });
    await expect(cache.windowFor(key, read)).resolves.toBe(1_000_000);
    cache.onEvent({ type: 'turn.step', agentId: 'subagent-1' });
    await expect(cache.windowFor(key, read)).resolves.toBe(1_000_000);
    await expect(cache.windowFor(key, read)).resolves.toBe(1_000_000);
    expect(read).toHaveBeenCalledTimes(3);

    cache.onEvent({ type: 'turn.step' });
    read.mockResolvedValue(400_000);
    await expect(cache.windowFor(key, read)).resolves.toBe(400_000);
    await expect(cache.windowFor(key, read)).resolves.toBe(400_000);
    expect(read).toHaveBeenCalledTimes(4);
  });

  it('does not keep a window whose read began before the first main-loop step finished', async () => {
    const cache = new BandWindowCache();
    let finishRead = (_window: number): void => {};
    const pending = cache.windowFor(key, () => new Promise<number>((resolve) => { finishRead = resolve; }));
    cache.onEvent({ type: 'turn.step' });
    finishRead(1_000_000);
    await expect(pending).resolves.toBe(1_000_000);

    await expect(cache.windowFor(key, async () => 400_000)).resolves.toBe(400_000);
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

  it('a session switch drops the cached window and settlement state', async () => {
    const cache = settledCache();
    const read = vi.fn(async () => 400_000);
    await cache.windowFor(key, read);

    // Same key on purpose: another session's key would miss the cache anyway.
    cache.onEvent({ type: 'session.switch' });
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
