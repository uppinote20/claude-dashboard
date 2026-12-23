/**
 * Rate limit widgets - displays 5h and 7d usage limits
 * @handbook 6.2-stale-while-error
 * Note: These widgets return null when using z.ai provider,
 * allowing zaiUsage widget to display instead.
 * @handbook 3.3-widget-data-sources
 * @handbook 7.2-provider-detection
 * @tested scripts/__tests__/rate-limit.test.ts
 */

import type { Widget } from './base.js';
import type { Config, WidgetContext, RateLimitData, SpendLimitData, UsageLimits } from '../types.js';
import { getColorForPercent, colorize, getTheme } from '../utils/colors.js';
import { ICON } from '../utils/emoji.js';
import { formatCost, formatTimeRemaining } from '../utils/formatters.js';
import { hasNoSubscriptionQuota, isZaiProvider } from '../utils/provider.js';

type LabelKey = '5h' | '7d_all' | '7d_sonnet' | '7d_fable';
type LimitKey = keyof UsageLimits;

function renderRateLimit(data: RateLimitData, ctx: WidgetContext, labelKey: LabelKey): string {
  if (data.isError) {
    return colorize(ICON.warning, getTheme().warning);
  }

  const { translations: t } = ctx;
  const color = getColorForPercent(data.utilization);
  const label = `${t.labels[labelKey]}: ${colorize(`${data.utilization}%`, color)}`;

  if (!data.resetsAt) return label;
  return `${label} (${formatTimeRemaining(data.resetsAt, t)})`;
}

function getLimitData(limits: UsageLimits | null | undefined, key: LimitKey): RateLimitData | null {
  const limit = limits?.[key];
  if (!limit) return null;

  return {
    utilization: Math.round(limit.utilization),
    resetsAt: limit.resets_at,
  };
}

/**
 * Check if Anthropic rate limits should be hidden (z.ai uses different quota system)
 */
function shouldHideAnthropicLimits(): boolean {
  return isZaiProvider();
}

/**
 * Check if the plan has model-scoped weekly limits (only available from the OAuth API, not stdin)
 */
export function hasScopedWeeklyLimits(plan: Config['plan']): boolean {
  return plan !== 'pro';
}

/**
 * 5-hour rate limit widget
 */
export const rateLimit5hWidget: Widget<RateLimitData> = {
  id: 'rateLimit5h',
  name: '5h Rate Limit',

  async getData(ctx: WidgetContext): Promise<RateLimitData | null> {
    if (shouldHideAnthropicLimits()) return null;
    const { rateLimits } = ctx;
    // Show warning if API failed (only in this widget to avoid duplicates)
    if (!rateLimits?.five_hour && !rateLimits?.seven_day) {
      // API key, cloud provider or gateway session: there is no window to fail on
      if (hasNoSubscriptionQuota(ctx.stdin)) return null;
      return { utilization: 0, resetsAt: null, isError: true };
    }
    // A weekly window alone means no 5h limit (verified Ultra accounts), not a failure
    return getLimitData(rateLimits, 'five_hour');
  },

  render(data: RateLimitData, ctx: WidgetContext): string {
    return renderRateLimit(data, ctx, '5h');
  },
};

/**
 * 7-day rate limit widget (Pro, Max and Ultra plans)
 */
export const rateLimit7dWidget: Widget<RateLimitData> = {
  id: 'rateLimit7d',
  name: '7d Rate Limit',

  async getData(ctx: WidgetContext): Promise<RateLimitData | null> {
    if (shouldHideAnthropicLimits()) return null;
    return getLimitData(ctx.rateLimits, 'seven_day');
  },

  render(data: RateLimitData, ctx: WidgetContext): string {
    return renderRateLimit(data, ctx, '7d_all');
  },
};

/**
 * 7-day Sonnet-only rate limit widget (Max and Ultra plans).
 *
 * DEPRECATED (~2026-06): with the Sonnet 5 launch Anthropic merged the separate
 * Sonnet weekly limit into the unified all-models weekly bucket, so the usage API
 * now returns `seven_day_sonnet: null`. getData() therefore returns null and the
 * widget stays hidden. Kept in the registry so existing configs/presets don't break
 * and it auto-restores if Anthropic ever repopulates the field.
 */
export const rateLimit7dSonnetWidget: Widget<RateLimitData> = {
  id: 'rateLimit7dSonnet',
  name: '7d Sonnet Rate Limit',

  async getData(ctx: WidgetContext): Promise<RateLimitData | null> {
    if (shouldHideAnthropicLimits()) return null;
    if (!hasScopedWeeklyLimits(ctx.config.plan)) return null;
    return getLimitData(ctx.rateLimits, 'seven_day_sonnet');
  },

  render(data: RateLimitData, ctx: WidgetContext): string {
    return renderRateLimit(data, ctx, '7d_sonnet');
  },
};

/**
 * 7-day Fable-only rate limit widget (Max and Ultra plans).
 *
 * Unlike Sonnet, Fable never had a flat `seven_day_fable` field — the API
 * only exposes it as a `weekly_scoped` entry in `limits[]`, so this widget's
 * data only ever comes from api-client.ts's array parsing, never from stdin.
 */
export const rateLimit7dFableWidget: Widget<RateLimitData> = {
  id: 'rateLimit7dFable',
  name: '7d Fable Rate Limit',

  async getData(ctx: WidgetContext): Promise<RateLimitData | null> {
    if (shouldHideAnthropicLimits()) return null;
    if (!hasScopedWeeklyLimits(ctx.config.plan)) return null;
    return getLimitData(ctx.rateLimits, 'seven_day_fable');
  },

  render(data: RateLimitData, ctx: WidgetContext): string {
    return renderRateLimit(data, ctx, '7d_fable');
  },
};

/**
 * Claude apps gateway spend limit, from stdin only. Dollar figures reach stdin after the
 * percentage does (and need Claude Code 2.1.284+), so the widget works without them.
 */
export const spendLimitWidget: Widget<SpendLimitData> = {
  id: 'spendLimit',
  name: 'Spend Limit',

  async getData(ctx: WidgetContext): Promise<SpendLimitData | null> {
    const limit = ctx.stdin.rate_limits?.spend_limit;
    if (!limit || typeof limit.used_percentage !== 'number') return null;

    const { used_usd: usedUsd, limit_usd: limitUsd, resets_at: resetsAt } = limit;
    return {
      utilization: Math.round(limit.used_percentage),
      resetsAt: resetsAt > 0 ? new Date(resetsAt * 1000).toISOString() : null,
      ...(typeof usedUsd === 'number' && typeof limitUsd === 'number' ? { amount: { usedUsd, limitUsd } } : {}),
    };
  },

  render(data: SpendLimitData, ctx: WidgetContext): string {
    const { translations: t } = ctx;
    const parts = [`${t.labels.spend}: ${colorize(`${data.utilization}%`, getColorForPercent(data.utilization))}`];
    if (data.amount) parts.push(`${formatCost(data.amount.usedUsd)}/${formatCost(data.amount.limitUsd)}`);
    if (data.resetsAt) parts.push(`(${formatTimeRemaining(data.resetsAt, t)})`);
    return parts.join(' ');
  },
};
