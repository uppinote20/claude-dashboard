/**
 * Budget tracking utilities
 * Tracks daily spending and compares against user-defined budget limits.
 *
 * Strategy: Each status line invocation reports the current session's total cost.
 * We store per-session "last seen cost" to compute the delta (new spending since last check),
 * then add that delta to the daily total. This prevents double-counting when the
 * status line runs multiple times per session. A session seen for the first time may start at a
 * cost it did not spend (a fork, a resume): inherited-cost.ts tells how much.
 * @handbook 3.3-widget-data-sources
 * @handbook 4.7-cross-process-file-cache
 * @tested scripts/__tests__/widgets.test.ts
 * @tested scripts/__tests__/budget.test.ts
 */

import { readFile } from 'fs/promises';
import { debugLog } from './debug.js';
import { fileCachePath, writeAtomic } from './file-cache.js';
import { getInheritedCost } from './inherited-cost.js';

const BUDGET_FILE = fileCachePath('budget.json');

interface BudgetState {
  /** Local date (YYYY-MM-DD) of the current tracking day */
  date: string;
  /** Total cost accumulated today across all sessions */
  dailyTotal: number;
  /** Per-session last-seen cost to compute deltas, the session that spent last at the end */
  sessions: Record<string, number>;
}

/**
 * In-memory cache to avoid repeated file I/O within a single process
 */
let budgetCache: BudgetState | null = null;

/** Deduplicate concurrent calls within the same render cycle */
let pendingRecordDaily: Promise<number> | null = null;

/**
 * Get today's local date as YYYY-MM-DD
 */
function getToday(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * Load budget state from disk, restarting the daily total if the date has changed
 */
async function loadBudgetState(): Promise<BudgetState> {
  const today = getToday();

  if (budgetCache && budgetCache.date === today) {
    return budgetCache;
  }

  const fresh: BudgetState = { date: today, dailyTotal: 0, sessions: {} };

  try {
    const content = await readFile(BUDGET_FILE, 'utf-8');
    const state = JSON.parse(content) as BudgetState;

    if (
      !Number.isFinite(state.dailyTotal) ||
      !state.sessions || typeof state.sessions !== 'object'
    ) {
      return fresh;
    }

    if (state.date !== today) {
      // Keep the last-seen costs, so a session still running adds only what it spends from now on.
      // Only the 1000 that spent last, to bound the file.
      fresh.sessions = Object.fromEntries(Object.entries(state.sessions).slice(-1000));
      return fresh;
    }

    budgetCache = state;
    return state;
  } catch {
    return fresh;
  }
}

/**
 * Save budget state to disk (fire-and-forget safe)
 */
async function saveBudgetState(state: BudgetState): Promise<void> {
  try {
    await writeAtomic(BUDGET_FILE, JSON.stringify(state));
    budgetCache = state;
  } catch (error) {
    debugLog('budget', 'Failed to save budget state', error);
  }
}

/**
 * Record session cost and return current daily total.
 * Uses delta tracking to prevent double-counting.
 *
 * @param sessionId - Current session identifier
 * @param sessionCost - Total cost for this session so far
 * @param transcriptPath - The session's transcript, to tell a cost it started with from its own
 * @returns Current daily total cost
 */
export async function recordCostAndGetDaily(
  sessionId: string,
  sessionCost: number,
  transcriptPath?: string,
): Promise<number> {
  // Deduplicate concurrent calls (budget + todayCost widgets render in same Promise.all).
  // Assumes all concurrent callers in a single render cycle pass the same sessionId/sessionCost.
  if (pendingRecordDaily) return pendingRecordDaily;
  pendingRecordDaily = recordCostAndGetDailyImpl(sessionId, sessionCost, transcriptPath);
  try {
    return await pendingRecordDaily;
  } finally {
    pendingRecordDaily = null;
  }
}

async function recordCostAndGetDailyImpl(
  sessionId: string,
  sessionCost: number,
  transcriptPath: string | undefined,
): Promise<number> {
  const state = await loadBudgetState();

  const isNew = !(sessionId in state.sessions);

  // Skip zero-cost sessions to prevent unbounded map growth
  if (isNew && sessionCost <= 0) return state.dailyTotal;

  const lastSeen = isNew
    ? await getInheritedCost(sessionId, sessionCost, transcriptPath)
    : state.sessions[sessionId];
  if (lastSeen === null) return state.dailyTotal;

  const delta = Math.max(0, sessionCost - lastSeen);

  // Skip save when nothing changed. A new session is saved even so: what told its inherited
  // cost apart (a fork has no transcript yet) is gone by the next render.
  if (delta === 0 && !isNew) return state.dailyTotal;

  state.dailyTotal += delta;
  // Re-inserted, so key order is by last spending: a new day keeps the newest sessions
  delete state.sessions[sessionId];
  state.sessions[sessionId] = Math.max(sessionCost, lastSeen);

  // Save asynchronously (don't block rendering)
  saveBudgetState(state).catch(() => {});

  return state.dailyTotal;
}
