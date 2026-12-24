/**
 * How fast each rate limit filled lately, from usage samples that every status line render
 * shares through one file. The limits themselves only say how much is used, so without the
 * samples a sudden burst after a quiet stretch would hide in the window's average.
 * @handbook 4.10-limit-history
 * @tested scripts/__tests__/limit-history.test.ts
 */

import type { LimitWindowLabel } from '../types.js';
import { getClaudeJsonPath } from './config-dir.js';
import { fileCachePath, loadFileCache, saveFileCache } from './file-cache.js';
import { hashToken } from './hash.js';
import type { WindowUsage } from './limit-window.js';

const MINUTE_MS = 60_000;

/**
 * The stretch that counts as lately. A whole day for the weekly window: a shorter one would
 * read an ordinary working hour as a pace kept up through the night.
 */
const LOOKBACK_MS: Record<LimitWindowLabel, number> = {
  '5h': 30 * MINUTE_MS,
  '7d': 24 * 60 * MINUTE_MS,
};
/** Samples kept per lookback */
const SAMPLES = 30;

/** [epoch ms, used percent], oldest first */
type Sample = [at: number, utilization: number];
/** Samples per window, by windowId */
type LimitHistory = Record<string, Sample[]>;

/**
 * One file per account (by its config directory), whose windows often reset at the same time:
 * resets fall on the half hour. Not one of file-cache's CLEANABLE_PREFIXES, since a night
 * without renders must not lose the day before.
 */
const historyFile = () => fileCachePath(`limit-history-${hashToken(getClaudeJsonPath())}.json`);

/** A window is known by its reset, to the minute: sources report the same one a second apart. */
function windowId(w: WindowUsage): string {
  return `${w.label}@${Math.round(w.resetsAt / MINUTE_MS)}`;
}

/**
 * Add the current usage to the shared history and return the recent rate of each window, in
 * percent per ms.
 */
export async function recordUsage(windows: WindowUsage[], now: number): Promise<number[]> {
  const history: LimitHistory = (await loadFileCache<LimitHistory>(historyFile(), Infinity))?.data ?? {};
  let changed = false;

  for (const w of windows) {
    const id = windowId(w);
    const samples = history[id] ?? [];
    const last = samples.at(-1);
    // Usage only grows within a window: less than before comes from a session with old figures.
    const isDue = !last || (now - last[0] >= LOOKBACK_MS[w.label] / SAMPLES && w.utilization >= last[1]);
    if (!isDue) continue;
    // Keep one sample from before the lookback, to know the usage at its start.
    const lastBefore = samples.findLastIndex(([at]) => at <= now - LOOKBACK_MS[w.label]);
    history[id] = [...samples.slice(Math.max(0, lastBefore)), [now, w.utilization]];
    changed = true;
  }

  if (changed) {
    const open = Object.entries(history).filter(([id]) => Number(id.split('@')[1]) * MINUTE_MS > now);
    await saveFileCache(historyFile(), Object.fromEntries(open));
  }
  return windows.map((w) => recentRate(w, history[windowId(w)], now));
}

/** Used percent at time `t`, on straight lines between `points`. */
function utilizationAt(points: Sample[], t: number): number {
  const next = points.findIndex(([at]) => at >= t);
  if (next <= 0) return points[0][1];
  const [fromAt, from] = points[next - 1];
  const [toAt, to] = points[next];
  return from + ((to - from) * (t - fromAt)) / (toAt - fromAt);
}

/**
 * The window's own start counts as a sample of 0%, so without any history this is the
 * average rate over the window so far.
 */
function recentRate(w: WindowUsage, samples: Sample[], now: number): number {
  const start = now - w.elapsedMs;
  const overMs = Math.min(LOOKBACK_MS[w.label], w.elapsedMs);
  const earlier = samples.filter(([at, used]) => at > start && at < now && used <= w.utilization);
  const points: Sample[] = [[start, 0], ...earlier, [now, w.utilization]];
  return (w.utilization - utilizationAt(points, now - overMs)) / overMs;
}
