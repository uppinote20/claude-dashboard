/**
 * Depletion time widget - when a rate limit runs out at the current pace
 *
 * Shown only while a window is on course to run out before it resets, at its average rate so
 * far or at its rate lately, whichever is higher: the recent one catches a burst that the
 * average still hides, the average keeps a pause from clearing the warning. The window that
 * runs out first wins:
 *   ⏳ ~40m to 5h
 * @handbook 3.3-widget-data-sources
 * @handbook 4.10-limit-history
 * @tested scripts/__tests__/widgets.test.ts
 * @tested scripts/__tests__/limit-history.test.ts
 */

import type { Widget } from './base.js';
import type { WidgetContext, DepletionTimeData } from '../types.js';
import { colorize, getTheme } from '../utils/colors.js';
import { ICON } from '../utils/emoji.js';
import { formatTimeRemaining } from '../utils/formatters.js';
import { recordUsage } from '../utils/limit-history.js';
import { getWindowUsage } from '../utils/limit-window.js';

/**
 * Elapsed share of a window (percent) below which its rate is too noisy to extrapolate:
 * 15 minutes of the 5h window, about 8 hours of the 7d one.
 */
const MIN_ELAPSED_PERCENT = 5;

export const depletionTimeWidget: Widget<DepletionTimeData> = {
  id: 'depletionTime',
  name: 'Depletion Time',

  async getData(ctx: WidgetContext): Promise<DepletionTimeData | null> {
    const now = Date.now();
    const windows = getWindowUsage(ctx, now);
    // Already out: nothing left to predict, and the limit widgets show the 100%
    if (windows.some((w) => w.utilization >= 100)) return null;

    const recentRates = await recordUsage(windows, now);
    const estimates = windows
      .flatMap((w, i) => {
        if (w.elapsedPercent < MIN_ELAPSED_PERCENT) return [];
        const rate = Math.max(w.utilization / w.elapsedMs, recentRates[i]);
        // Never (Infinity) at a rate of 0
        const depletesAt = now + (100 - w.utilization) / rate;
        return depletesAt < w.resetsAt ? [{ limitType: w.label, depletesAt }] : [];
      })
      .sort((a, b) => a.depletesAt - b.depletesAt);
    return estimates[0] ?? null;
  },

  render(data: DepletionTimeData, ctx: WidgetContext): string {
    const { translations: t } = ctx;
    const timeLeft = formatTimeRemaining(new Date(data.depletesAt), t);
    return colorize(`${ICON.hourglass} ~${timeLeft} ${t.widgets.toLimit} ${data.limitType}`, getTheme().warning);
  },
};
