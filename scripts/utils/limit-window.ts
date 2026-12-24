/**
 * Usage of the 5h/7d rate limit windows against the elapsed share of each window, which
 * the reset time and the window length give. Shared by the pace and depletionTime widgets.
 * @handbook 3.3-widget-data-sources
 * @tested scripts/__tests__/limit-window.test.ts
 */

import type { LimitWindowLabel, UsageLimits, WidgetContext } from '../types.js';
import { shouldHideAnthropicLimits } from './provider.js';

const HOUR_MS = 3_600_000;

const WINDOWS: ReadonlyArray<{ key: keyof UsageLimits; label: LimitWindowLabel; lengthMs: number }> = [
  { key: 'five_hour', label: '5h', lengthMs: 5 * HOUR_MS },
  { key: 'seven_day', label: '7d', lengthMs: 7 * 24 * HOUR_MS },
];

export interface WindowUsage {
  label: LimitWindowLabel;
  /** Used share of the limit in percent */
  utilization: number;
  /** Epoch ms */
  resetsAt: number;
  elapsedMs: number;
  /** Elapsed share of the window in percent */
  elapsedPercent: number;
  /** Percentage points ahead (+) or behind (-) an even spend over the window */
  delta: number;
}

/**
 * The windows whose position is known, or none when the limits do not apply to the session.
 * A window without a reset time, or whose reset has passed (stale cached usage), is left out.
 */
export function getWindowUsage(ctx: WidgetContext, now: number): WindowUsage[] {
  if (shouldHideAnthropicLimits(ctx.stdin)) return [];

  return WINDOWS.flatMap(({ key, label, lengthMs }) => {
    const limit = ctx.rateLimits?.[key];
    if (!limit?.resets_at) return [];
    const resetsAt = Date.parse(limit.resets_at);
    const remainingMs = resetsAt - now;
    // Negated so an unparsable date (NaN) is dropped too
    if (!(remainingMs > 0)) return [];

    const { utilization } = limit;
    const elapsedMs = Math.max(0, lengthMs - remainingMs);
    const elapsedPercent = (elapsedMs / lengthMs) * 100;
    // `|| 0` turns Math.round's -0 into 0
    return [{ label, utilization, resetsAt, elapsedMs, elapsedPercent, delta: Math.round(utilization - elapsedPercent) || 0 }];
  });
}
