/**
 * @handbook 8.1-test-structure
 * @covers scripts/utils/budget.ts
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

let file: string;
/** Written aside, not in place yet */
let written: string;
vi.mock('fs/promises', () => ({
  mkdir: async () => undefined,
  readFile: async () => file,
  writeFile: async (_path: string, data: string) => { written = data; },
  rename: async () => { file = written; },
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

  it('adds only the new spending of a session that runs past midnight', async () => {
    vi.stubEnv('TZ', 'Asia/Tokyo');

    expect(await render('2026-12-23T22:00:00+09:00', 'a', 3)).toBe(3);
    expect(await render('2026-12-24T08:30:00+09:00', 'a', 3)).toBe(0);
    expect(await render('2026-12-24T09:01:00+09:00', 'a', 3.5)).toBe(0.5);
    expect(await render('2026-12-25T09:00:00+09:00', 'b', 1)).toBe(1);
    expect(await render('2026-12-25T09:05:00+09:00', 'a', 4)).toBe(1.5);
  });

  it('keeps the newest 1000 sessions over a day change', async () => {
    vi.stubEnv('TZ', 'UTC');
    const sessions = Object.fromEntries(Array.from({ length: 1001 }, (_, i) => [`s${i}`, 1]));
    file = JSON.stringify({ date: '2026-12-23', dailyTotal: 1001, sessions });

    await render('2026-12-24T12:00:00Z', 's1000', 2);

    const saved = JSON.parse(file);
    expect(saved.dailyTotal).toBe(1);
    expect(Object.keys(saved.sessions)).toHaveLength(1000);
    expect(saved.sessions).not.toHaveProperty('s0');
  });

  it('counts a session as newest by its last spending, not by when it started', async () => {
    vi.stubEnv('TZ', 'UTC');
    // `old` started first and is still running
    const sessions = Object.fromEntries(['old', ...Array.from({ length: 1000 }, (_, i) => `s${i}`)].map((id) => [id, 1]));
    file = JSON.stringify({ date: '2026-12-23', dailyTotal: 1001, sessions });

    expect(await render('2026-12-23T23:00:00Z', 'old', 5)).toBe(1005);
    expect(await render('2026-12-24T01:00:00Z', 'old', 6)).toBe(1);
  });
});
