/**
 * How much of a session's cost was there before the session spent anything itself.
 *
 * `cost.total_cost_usd` alone cannot tell: `--resume <id> --fork-session` starts a new session id
 * at the origin's cost, while `/branch` and `/clear` start one at zero.
 * @handbook 3.3-widget-data-sources
 * @tested scripts/__tests__/budget.test.ts
 */

import { readFile } from 'fs/promises';
import { debugLog } from './debug.js';
import { resolveRenderMode } from './render-mode.js';
import { isErrnoException } from './session.js';

interface Entry {
  type?: string;
  sessionId?: string;
  timestamp?: string;
  /** On every entry `/branch` copied; `--fork-session` leaves no mark on the ones it copies */
  forkedFrom?: unknown;
  /** Of a `cost-state`, written when the session closes and restored when it is resumed */
  totalCostUSD?: number;
}

function parseEntry(line: string): Entry | null {
  try {
    return JSON.parse(line) as Entry;
  } catch {
    return null;
  }
}

/**
 * The part of `cost` a session seen for the first time did not spend today, or null while the
 * session has made no request: right after a switch the mod still reports the previous session's
 * cost under the new id, so such a figure must not even be kept as a baseline.
 *
 * Reads the whole transcript, so call it only for a session that is not tracked yet.
 */
export async function getInheritedCost(
  sessionId: string,
  cost: number,
  transcriptPath: string | undefined,
): Promise<number | null> {
  if (!transcriptPath) {
    // The mod's first render comes before it learns the path. A new session has no cost by then.
    return resolveRenderMode(process.env).fromMod ? cost : 0;
  }

  let transcript: string;
  try {
    transcript = await readFile(transcriptPath, 'utf-8');
  } catch (error) {
    // A fork has no transcript before its first request, and a session of its own no cost
    if (isErrnoException(error, 'ENOENT')) return cost;
    debugLog('budget', 'Failed to read the transcript', error);
    return 0;
  }

  const midnight = new Date().setHours(0, 0, 0, 0);
  let restored = 0;
  let hasRequest = false;
  let spentBeforeToday = false;

  for (const line of transcript.split('\n')) {
    // Most of a transcript is other entries: parse only what may matter
    if (!line.includes('"type":"assistant"') && !line.includes('"type":"cost-state"')) continue;

    const entry = parseEntry(line);
    if (entry?.type === 'cost-state' && entry.sessionId === sessionId && typeof entry.totalCostUSD === 'number') {
      restored = entry.totalCostUSD;
      spentBeforeToday = false;
    } else if (entry?.type === 'assistant' && !entry.forkedFrom) {
      hasRequest = true;
      if (Date.parse(entry.timestamp ?? '') < midnight) spentBeforeToday = true;
    }
  }

  if (!hasRequest) return null;
  // Spending on both sides of midnight cannot be told apart, so none of it counts
  return spentBeforeToday ? Math.max(cost, restored) : restored;
}
