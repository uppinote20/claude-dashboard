/**
 * How much of the cost of a session seen for the first time was not spent today.
 *
 * `cost.total_cost_usd` alone cannot tell: `--resume <id> --fork-session` starts a new session id
 * at the origin's cost, while `/branch` and `/clear` start one at zero.
 * @handbook 3.3-widget-data-sources
 * @tested scripts/__tests__/budget.test.ts
 */

import { stat } from 'fs/promises';
import { debugLog } from './debug.js';
import { resolveRenderMode } from './render-mode.js';
import { isErrnoException } from './session.js';
import { parseTranscript } from './transcript-parser.js';

/**
 * The part of `cost` a session seen for the first time did not spend today, or null when that
 * cannot be told yet, so ask again on the next render: the transcript could not be read, or shows
 * no request of the session's own, as the cost may be another session's or the transcript lag behind.
 *
 * The first parse of a long transcript may take several renders, each going on where the last one
 * was killed.
 */
export async function getInheritedCost(
  cost: number,
  transcriptPath: string | undefined,
): Promise<number | null> {
  if (!transcriptPath) {
    // The mod's first render comes before it learns the path. A new session has no cost by then.
    return resolveRenderMode(process.env).fromMod ? cost : 0;
  }

  const transcript = await parseTranscript(transcriptPath);
  if (!transcript) {
    // A fork has no transcript before its first request, and a session of its own no cost
    if (await isMissing(transcriptPath)) return cost;
    debugLog('budget', `Failed to read the transcript ${transcriptPath}`);
    return null;
  }
  if (!transcript.hasOwnRequest) return null;

  // Spending on both sides of midnight cannot be told apart, so none of it counts
  const midnight = new Date().setHours(0, 0, 0, 0);
  const since = transcript.firstRequestSinceCloseAt;
  return since !== null && since < midnight ? cost : transcript.closedCostUSD;
}

async function isMissing(path: string): Promise<boolean> {
  try {
    await stat(path);
    return false;
  } catch (error) {
    return isErrnoException(error, 'ENOENT');
  }
}
