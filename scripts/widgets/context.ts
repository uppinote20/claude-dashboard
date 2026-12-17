/**
 * Context widgets - full display plus bar/percentage/usage sub-widgets
 * @handbook 3.3-widget-data-sources
 * @handbook 3.6-derived-widgets
 * @tested scripts/__tests__/widgets.test.ts
 */

import type { Widget } from './base.js';
import type { WidgetContext, ContextData } from '../types.js';
import { getColorForPercent, colorize, getSeparator } from '../utils/colors.js';
import { formatTokens, calculatePercent } from '../utils/formatters.js';
import { renderProgressBar } from '../utils/progress-bar.js';
import { getConfiguredCompactWindow } from '../utils/compact-window.js';

/** Auto-compact windows Claude Code picks by default: `auto` on native-1M models, and 200K. */
const DEFAULT_COMPACT_WINDOWS = [400_000, 200_000];
/** Claude Code treats any smaller auto-compact window as this minimum. */
const MIN_COMPACT_WINDOW = 100_000;

/**
 * The window `used_percentage` is measured against. Since Claude Code 2.1.336 that is the
 * auto-compact window (the full window only when auto-compact is off), which stdin does not
 * report. The percentage is an integer, so dividing by it gives a range, not a size
 * (306K at 77% is 395K–400K). Instead, take the known window whose percentage matches
 * (the configured one first, then the defaults), and derive one only when none does
 * (e.g. a `--autocompact` flag the statusline can't see).
 */
export function resolveContextBasis(
  tokens: number,
  percent: number | null | undefined,
  windowSize: number,
  configuredWindow?: number
): number {
  if (typeof percent !== 'number' || percent <= 0 || tokens <= 0) return windowSize;

  const distance = (size: number) => Math.abs((tokens * 100) / size - percent);
  // Accept both rounding and flooring of the exact percentage.
  const fits = (size: number) => {
    const exact = (tokens * 100) / size;
    return exact >= percent - 0.5 && exact < percent + 1;
  };
  // A configured window the percentage agrees with is the answer; ranking it against the
  // defaults would let a closer default win at low percentages (8K at 2% vs 500K: 400K).
  if (configuredWindow && configuredWindow <= windowSize && fits(configuredWindow)) {
    return configuredWindow;
  }
  const matched = [windowSize, ...DEFAULT_COMPACT_WINDOWS]
    .filter((size) => size <= windowSize && fits(size))
    .sort((a, b) => distance(a) - distance(b))[0];
  if (matched) return matched;

  // No known window matches: derive one, to the nearest 10K. Below the minimum window the
  // tokens and percentage disagree, so keep the reported window.
  const derived = Math.round((tokens * 100) / percent / 10_000) * 10_000;
  return derived < MIN_COMPACT_WINDOW ? windowSize : Math.min(derived, windowSize);
}

async function getContextData(ctx: WidgetContext): Promise<ContextData | null> {
  const { context_window, model } = ctx.stdin;
  const usage = context_window?.current_usage;
  const windowSize = context_window?.context_window_size || 200000;
  const officialPercent = context_window?.used_percentage;

  // Since 2.1.132 total_input_tokens is the current context too; the dashboard mod, which
  // has no per-request usage, supplies only this.
  const inputTokens = usage
    ? usage.input_tokens + usage.cache_creation_input_tokens + usage.cache_read_input_tokens
    : context_window?.total_input_tokens ?? 0;
  const outputTokens = usage?.output_tokens ?? 0;

  // Resolve the basis from the tokens shown, so numerator, denominator and percentage agree.
  // The guard skips the settings.json read when there is no percentage to match.
  const contextSize = typeof officialPercent === 'number' && officialPercent > 0
    ? resolveContextBasis(
        inputTokens,
        officialPercent,
        windowSize,
        await getConfiguredCompactWindow(model?.id ?? '')
      )
    : windowSize;
  const percentage = typeof officialPercent === 'number'
    ? Math.round(officialPercent)
    : usage ? calculatePercent(inputTokens, contextSize) : 0;

  return {
    inputTokens,
    outputTokens,
    totalTokens: inputTokens + outputTokens,
    contextSize,
    percentage,
  };
}

function renderBar(data: ContextData): string {
  return renderProgressBar(data.percentage);
}

function renderPercentage(data: ContextData): string {
  return colorize(`${data.percentage}%`, getColorForPercent(data.percentage));
}

function renderUsage(data: ContextData): string {
  return `${formatTokens(data.inputTokens)}/${formatTokens(data.contextSize)}`;
}

export const contextWidget: Widget<ContextData> = {
  id: 'context',
  name: 'Context',
  getData: getContextData,

  render(data: ContextData): string {
    return [renderBar(data), renderPercentage(data), renderUsage(data)].join(getSeparator());
  },
};

export const contextBarWidget: Widget<ContextData> = {
  id: 'contextBar',
  name: 'Context (Bar)',
  getData: getContextData,
  render: renderBar,
};

export const contextPercentageWidget: Widget<ContextData> = {
  id: 'contextPercentage',
  name: 'Context (Percentage)',
  getData: getContextData,
  render: renderPercentage,
};

export const contextUsageWidget: Widget<ContextData> = {
  id: 'contextUsage',
  name: 'Context (Usage)',
  getData: getContextData,
  render: renderUsage,
};
