/**
 * How much of the cost of a session seen for the first time was not spent today.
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
  timestamp?: string;
  /** On every entry `/branch` copied; a fork leaves no such mark on the ones it copies */
  forkedFrom?: unknown;
  /**
   * Of a `cost-state`, written when a session closes and restored when its transcript is opened
   * again. Some forks copy the origin's along with its id, so the id does not matter.
   */
  totalCostUSD?: number;
}

/**
 * The part of `cost` a session seen for the first time did not spend today, or null while its
 * transcript shows no request of its own: the cost may be another session's or the transcript
 * lag behind, so ask again on the next render.
 *
 * Reads the whole transcript, so call it only for a session that is not tracked yet.
 */
export async function getInheritedCost(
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
  let inherited = 0;
  let hasRequest = false;

  for (const line of transcript.split('\n')) {
    // Most of a transcript is other entries: parse only what may matter
    if (!line.includes('"type":"assistant"') && !line.includes('"type":"cost-state"')) continue;

    let entry: Entry;
    try {
      entry = JSON.parse(line) as Entry;
    } catch {
      continue; // Still being written
    }
    if (entry.type === 'cost-state' && typeof entry.totalCostUSD === 'number') {
      inherited = entry.totalCostUSD;
    } else if (entry.type === 'assistant' && !entry.forkedFrom) {
      hasRequest = true;
      // Spending on both sides of midnight cannot be told apart, so none of it counts
      if (Date.parse(entry.timestamp ?? '') < midnight) inherited = cost;
    }
  }
  return hasRequest ? inherited : null;
}
