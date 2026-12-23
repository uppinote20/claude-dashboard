/**
 * @handbook 8.1-test-structure
 * @covers scripts/widgets/rate-limit.ts
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  rateLimit5hWidget,
  rateLimit7dWidget,
  rateLimit7dSonnetWidget,
  rateLimit7dFableWidget,
  spendLimitWidget,
  hasScopedWeeklyLimits,
} from '../widgets/rate-limit.js';
import type { WidgetContext, UsageLimits, Config, StdinInput } from '../types.js';
import { ICON } from '../utils/emoji.js';
import { MOCK_TRANSLATIONS, MOCK_CONFIG, MOCK_STDIN } from './fixtures.js';

// Helper to create widget context
function createContext(rateLimits: UsageLimits | null | undefined, config?: Partial<Config>): WidgetContext {
  return {
    stdin: MOCK_STDIN,
    config: { ...MOCK_CONFIG, ...config },
    translations: MOCK_TRANSLATIONS,
    rateLimits,
  };
}

describe('rate-limit widgets', () => {
  // A contributor's own per-request auth would turn the ⚠️ cases into hidden ones
  beforeEach(() => {
    for (const name of ['CLAUDE_CODE_USE_BEDROCK', 'CLAUDE_CODE_USE_VERTEX', 'CLAUDE_CODE_USE_FOUNDRY', 'ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN']) {
      vi.stubEnv(name, '');
    }
  });
  afterEach(() => vi.unstubAllEnvs());

  describe('rateLimit5hWidget', () => {
    it('should return error data when rateLimits is null (API failed)', async () => {
      const ctx = createContext(null);
      const data = await rateLimit5hWidget.getData(ctx);

      expect(data).not.toBeNull();
      expect(data?.isError).toBe(true);
    });

    it('should hide instead of warning when the session has no subscription quota', async () => {
      vi.stubEnv('CLAUDE_CODE_USE_BEDROCK', '1');
      expect(await rateLimit5hWidget.getData(createContext(null))).toBeNull();
    });

    it('should render warning icon when API failed', () => {
      const ctx = createContext(null);
      const errorData = { utilization: 0, resetsAt: null, isError: true };
      const result = rateLimit5hWidget.render(errorData, ctx);

      // Should contain warning emoji (with or without ANSI codes)
      expect(result).toContain(ICON.warning);
    });

    it('should return error data when no window is available (malformed response)', async () => {
      const ctx = createContext({
        five_hour: null,
        seven_day: null,
        seven_day_sonnet: null,
      });
      const data = await rateLimit5hWidget.getData(ctx);

      expect(data).not.toBeNull();
      expect(data?.isError).toBe(true);
    });

    it('should hide when only the weekly window exists (verified Ultra has no 5h limit)', async () => {
      const ctx = createContext({
        five_hour: null,
        seven_day: { utilization: 4, resets_at: null },
        seven_day_sonnet: null,
      });
      const data = await rateLimit5hWidget.getData(ctx);

      expect(data).toBeNull();
    });

    it('should return correct data when five_hour is available', async () => {
      const ctx = createContext({
        five_hour: { utilization: 45.7, resets_at: '2024-01-01T12:00:00Z' },
        seven_day: null,
        seven_day_sonnet: null,
      });
      const data = await rateLimit5hWidget.getData(ctx);

      expect(data).not.toBeNull();
      expect(data?.utilization).toBe(46); // Rounded
      expect(data?.resetsAt).toBe('2024-01-01T12:00:00Z');
      expect(data?.isError).toBeUndefined();
    });

    it('should render utilization percentage', () => {
      const ctx = createContext(null);
      const data = { utilization: 75, resetsAt: null };
      const result = rateLimit5hWidget.render(data, ctx);

      expect(result).toContain('5h');
      expect(result).toContain('75%');
    });
  });

  describe('rateLimit7dWidget', () => {
    it('should return data for pro plan when seven_day is available', async () => {
      const ctx = createContext(
        { five_hour: null, seven_day: { utilization: 50, resets_at: null }, seven_day_sonnet: null },
        { plan: 'pro' }
      );
      const data = await rateLimit7dWidget.getData(ctx);

      expect(data).toEqual({ utilization: 50, resetsAt: null });
    });

    it('should return null when API failed (different from 5h widget)', async () => {
      const ctx = createContext(null, { plan: 'max' });
      const data = await rateLimit7dWidget.getData(ctx);

      // 7d widget returns null on API failure (5h widget handles the warning)
      expect(data).toBeNull();
    });

    it('should return data for max plan when seven_day is available', async () => {
      const ctx = createContext(
        { five_hour: null, seven_day: { utilization: 30, resets_at: null }, seven_day_sonnet: null },
        { plan: 'max' }
      );
      const data = await rateLimit7dWidget.getData(ctx);

      expect(data).not.toBeNull();
      expect(data?.utilization).toBe(30);
    });

    it('should render 7d label', () => {
      const ctx = createContext(null, { plan: 'max' });
      const data = { utilization: 50, resetsAt: null };
      const result = rateLimit7dWidget.render(data, ctx);

      expect(result).toContain('7d');
      expect(result).toContain('50%');
    });
  });

  describe('rateLimit7dSonnetWidget', () => {
    it('should return null for non-max plan', async () => {
      const ctx = createContext(
        { five_hour: null, seven_day: null, seven_day_sonnet: { utilization: 25, resets_at: null } },
        { plan: 'pro' }
      );
      const data = await rateLimit7dSonnetWidget.getData(ctx);

      expect(data).toBeNull();
    });

    it('should return data for max plan when seven_day_sonnet is available', async () => {
      const ctx = createContext(
        { five_hour: null, seven_day: null, seven_day_sonnet: { utilization: 25, resets_at: null } },
        { plan: 'max' }
      );
      const data = await rateLimit7dSonnetWidget.getData(ctx);

      expect(data).not.toBeNull();
      expect(data?.utilization).toBe(25);
    });

    it('should return null on max plan when seven_day_sonnet is null (deprecated: merged into unified weekly bucket)', async () => {
      const ctx = createContext(
        { five_hour: null, seven_day: null, seven_day_sonnet: null },
        { plan: 'max' }
      );
      const data = await rateLimit7dSonnetWidget.getData(ctx);

      expect(data).toBeNull();
    });

    it('should render 7d-S label', () => {
      const ctx = createContext(null, { plan: 'max' });
      const data = { utilization: 60, resetsAt: null };
      const result = rateLimit7dSonnetWidget.render(data, ctx);

      expect(result).toContain('7d-S');
      expect(result).toContain('60%');
    });
  });

  describe('rateLimit7dFableWidget', () => {
    it('should return null for non-max plan', async () => {
      const ctx = createContext(
        { five_hour: null, seven_day: null, seven_day_sonnet: null, seven_day_fable: { utilization: 52, resets_at: null } },
        { plan: 'pro' }
      );
      const data = await rateLimit7dFableWidget.getData(ctx);

      expect(data).toBeNull();
    });

    it.each(['max', 'ultra'] as const)('should return data for %s plan when seven_day_fable is available', async (plan) => {
      const ctx = createContext(
        { five_hour: null, seven_day: null, seven_day_sonnet: null, seven_day_fable: { utilization: 52, resets_at: null } },
        { plan }
      );
      const data = await rateLimit7dFableWidget.getData(ctx);

      expect(data?.utilization).toBe(52);
    });

    it('should return null when seven_day_fable is absent (non-Fable account)', async () => {
      const ctx = createContext(
        { five_hour: null, seven_day: null, seven_day_sonnet: null },
        { plan: 'max' }
      );
      const data = await rateLimit7dFableWidget.getData(ctx);

      expect(data).toBeNull();
    });

    it('should render 7d-F label', () => {
      const ctx = createContext(null, { plan: 'max' });
      const data = { utilization: 45, resetsAt: null };
      const result = rateLimit7dFableWidget.render(data, ctx);

      expect(result).toContain('7d-F');
      expect(result).toContain('45%');
    });
  });

  describe('spendLimitWidget', () => {
    const withLimit = (spend_limit: NonNullable<StdinInput['rate_limits']>['spend_limit']): WidgetContext => ({
      ...createContext(null),
      stdin: { ...MOCK_STDIN, rate_limits: { spend_limit } },
    });
    const resets_at = Math.floor(Date.now() / 1000) + 2 * 86_400 + 60;

    it('should show percentage, dollars and reset time', async () => {
      const ctx = withLimit({ used_percentage: 62.8, resets_at, used_usd: 314.12, limit_usd: 500, period: 'monthly' });
      const data = await spendLimitWidget.getData(ctx);
      const result = spendLimitWidget.render(data!, ctx);

      expect(result).toContain('Spend: ');
      expect(result).toContain('63%');
      expect(result).toContain('$314.12/$500.00');
      expect(result).toContain('(2d');
    });

    it('should work before the gateway reports dollars, and above 100%', async () => {
      const ctx = withLimit({ used_percentage: 104, resets_at });
      const data = await spendLimitWidget.getData(ctx);
      const result = spendLimitWidget.render(data!, ctx);

      expect(result).toContain('104%');
      expect(result).not.toContain('$');
    });

    it('should hide without a spend limit', async () => {
      expect(await spendLimitWidget.getData(createContext(null))).toBeNull();
    });
  });

  describe('hasScopedWeeklyLimits', () => {
    it.each([
      ['pro', false],
      ['max', true],
      ['ultra', true],
    ] as const)('%s -> %s', (plan, expected) => {
      expect(hasScopedWeeklyLimits(plan)).toBe(expected);
    });
  });
});
