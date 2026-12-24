/**
 * @covers scripts/utils/budget.ts
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

let file: string;
vi.mock('fs/promises', () => ({
  mkdir: async () => undefined,
  readFile: async () => file,
  writeFile: async (_path: string, data: string) => { file = data; },
}));

/** One status line render at the given instant, in a fresh process. */
async function render(instant: string, sessionId: string, cost: number): Promise<number> {
  vi.setSystemTime(new Date(instant));
  vi.resetModules();
  const { recordCostAndGetDaily } = await import('../utils/budget.js');
  return recordCostAndGetDaily(sessionId, cost);
}

describe('daily cost', () => {
  beforeEach(() => {
    file = '';
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it.each([
    ['UTC', '+00:00'],
    ['Asia/Tokyo', '+09:00'],
    ['Asia/Kolkata', '+05:30'],
    ['America/Los_Angeles', '-08:00'],
    ['Pacific/Kiritimati', '+14:00'],
  ])('starts a new day at local midnight in %s', async (zone, offset) => {
    vi.stubEnv('TZ', zone);

    expect(await render(`2026-12-23T00:30:00${offset}`, 'a', 1)).toBe(1);
    expect(await render(`2026-12-23T23:30:00${offset}`, 'b', 2)).toBe(3);
    expect(await render(`2026-12-24T00:30:00${offset}`, 'c', 4)).toBe(4);
  });
});
