/**
 * Pace widget - how far each rate limit runs ahead of or behind an even spend
 *
 * delta = used % - elapsed % of the window, in percentage points:
 *   Pace: 5h ⇡40% 7d ⇣8%   the 5h window is 40 points ahead of even, the 7d one 8 behind
 *
 * @handbook 3.3-widget-data-sources
 * @tested scripts/__tests__/pace.test.ts
 */

import type { Widget } from './base.js';
import type { WidgetContext, PaceData } from '../types.js';
import { colorize, getTheme } from '../utils/colors.js';
import { getWindowUsage } from '../utils/limit-window.js';

/** Points over an even spend from which the widget turns from warning to danger. */
const DANGER_DELTA = 10;

function renderDelta(delta: number): string {
  const theme = getTheme();
  if (delta <= 0) return colorize(delta === 0 ? '±0%' : `⇣${-delta}%`, theme.safe);
  return colorize(`⇡${delta}%`, delta >= DANGER_DELTA ? theme.danger : theme.warning);
}

export const paceWidget: Widget<PaceData> = {
  id: 'pace',
  name: 'Pace',

  async getData(ctx: WidgetContext): Promise<PaceData | null> {
    const windows = getWindowUsage(ctx, Date.now());
    return windows.length > 0 ? { windows } : null;
  },

  render(data: PaceData, ctx: WidgetContext): string {
    const { translations: t } = ctx;
    const parts = data.windows.map(({ label, delta }) => `${t.labels[label]} ${renderDelta(delta)}`);
    return `${t.widgets.pace}: ${parts.join(' ')}`;
  },
};
