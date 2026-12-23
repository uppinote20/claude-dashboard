/**
 * @handbook 8.1-test-structure
 * @covers scripts/utils/limit-window.ts
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { getWindowUsage } from '../utils/limit-window.js';
import type { UsageLimits } from '../types.js';
import { MOCK_CONFIG, MOCK_STDIN, MOCK_TRANSLATIONS, NOW, limitAt, stubSubscriptionEnv } from './fixtures.js';

const usage = (five_hour: UsageLimits['five_hour'], seven_day: UsageLimits['seven_day'] = null) =>
  getWindowUsage(
    {
      stdin: MOCK_STDIN,
      config: MOCK_CONFIG,
      translations: MOCK_TRANSLATIONS,
      rateLimits: { five_hour, seven_day, seven_day_sonnet: null },
    },
    NOW
  );

describe('getWindowUsage', () => {
  beforeEach(stubSubscriptionEnv);
  afterEach(() => vi.unstubAllEnvs());

  it('derives the elapsed share from the reset time and the window length', () => {
    expect(usage(limitAt(60, 4))).toEqual([
      { label: '5h', utilization: 60, elapsedMs: 3_600_000, elapsedPercent: 20, delta: 40 },
    ]);
  });

  it('keeps the 5h then 7d order', () => {
    expect(usage(limitAt(1, 1), limitAt(1, 1)).map((w) => w.label)).toEqual(['5h', '7d']);
  });

  it('gives a negative delta behind an even spend, and never -0', () => {
    expect(usage(limitAt(60, 0.5))[0].delta).toBe(-30);
    expect(usage(limitAt(19.8, 4))[0].delta).toBe(0);
  });

  it('counts a reset further away than the window as nothing elapsed', () => {
    expect(usage(limitAt(3, 5.1))[0]).toMatchObject({ elapsedMs: 0, elapsedPercent: 0 });
  });

  it('leaves out windows whose position is unknown', () => {
    expect(usage(null)).toEqual([]);
    expect(usage({ utilization: 60, resets_at: null })).toEqual([]);
    expect(usage({ utilization: 60, resets_at: 'not a date' })).toEqual([]);
    expect(usage(limitAt(60, -1))).toEqual([]);
  });

  it('is empty when the limits do not apply to the session', () => {
    vi.stubEnv('ANTHROPIC_BASE_URL', 'https://api.z.ai/v1');
    expect(usage(limitAt(60, 4))).toEqual([]);
  });
});
