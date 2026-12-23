/**
 * Depletion time widget - when a rate limit runs out at the current pace
 *
 * Shown only while a window is on course to run out before it resets, i.e. while `pace`
 * shows it ahead of an even spend. The window that runs out first wins:
 *   ⏳ ~40m to 5h
 * @handbook 3.3-widget-data-sources
 * @tested scripts/__tests__/widgets.test.ts
 */

import type { Widget } from './base.js';
import type { WidgetContext, DepletionTimeData } from '../types.js';
import { colorize, getTheme } from '../utils/colors.js';
import { ICON } from '../utils/emoji.js';
import { formatTimeRemaining } from '../utils/formatters.js';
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

    const estimates = windows
      .filter((w) => w.elapsedPercent >= MIN_ELAPSED_PERCENT && w.delta > 0)
      .map((w) => ({
        limitType: w.label,
        // At the window's average rate so far
        depletesAt: now + (w.elapsedMs * (100 - w.utilization)) / w.utilization,
      }))
      .sort((a, b) => a.depletesAt - b.depletesAt);
    return estimates[0] ?? null;
  },

  render(data: DepletionTimeData, ctx: WidgetContext): string {
    const { translations: t } = ctx;
    const timeLeft = formatTimeRemaining(new Date(data.depletesAt), t);
    return colorize(`${ICON.hourglass} ~${timeLeft} ${t.widgets.toLimit} ${data.limitType}`, getTheme().warning);
  },
};
