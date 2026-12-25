/**
 * Budget tracking utilities
 * Tracks daily spending and compares against user-defined budget limits.
 *
 * Strategy: Each status line invocation reports the current session's total cost.
 * We store per-session "last seen cost" to compute the delta (new spending since last check),
 * then add that delta to the daily total. This prevents double-counting when the
 * status line runs multiple times per session. A session seen for the first time may start at a
 * cost it did not spend today (a fork, a resume): inherited-cost.ts tells how much.
 *
 * A session id can have several counts: one resumed after a kill starts over at the cost of its last
 * close, or at 0, and one open in two terminals has two at once. A lower cost may also just come
 * late, so counts are told apart by when they started, which stays the same for all their renders.
 * @handbook 3.3-widget-data-sources
 * @handbook 4.7-cross-process-file-cache
 * @tested scripts/__tests__/widgets.test.ts
 * @tested scripts/__tests__/budget.test.ts
 */

import { readFile } from 'fs/promises';
import type { StdinInput } from '../types.js';
import { debugLog } from './debug.js';
import { fileCachePath, writeAtomic } from './file-cache.js';
import { getInheritedCost } from './inherited-cost.js';
import { resolveRenderMode } from './render-mode.js';

const BUDGET_FILE = fileCachePath('budget.json');

/**
 * Starts closer than this are one count's. Its renders were seen to differ by 0.4s; a restart is off
 * by at least as long as the killed process ran, 5s for one that made a single request.
 */
const SAME_START_MS = 3_000;

interface BudgetState {
  /** Local date (YYYY-MM-DD) of the current tracking day */
  date: string;
  /** Total cost accumulated today across all sessions */
  dailyTotal: number;
  /**
   * Last-seen cost of each count to compute deltas, the one that spent last at the end. A session's
   * first count goes by the session id, any other by `<session id>@<start>`.
   */
  sessions: Record<string, number>;
  /**
   * When each count started (epoch ms), once a status line render has told. Apart from the costs, as
   * older versions share the file and expect plain numbers there.
   */
  starts?: Record<string, number>;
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
      fresh.starts = Object.fromEntries(
        Object.entries(state.starts ?? {}).filter(([key]) => key in fresh.sessions),
      );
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
 * @param stdin - What this render was given about the session: its id, the cost and duration so far,
 *   and the transcript, to tell a cost it started with from its own
 * @returns Current daily total cost
 */
export async function recordCostAndGetDaily(
  stdin: Pick<StdinInput, 'session_id' | 'cost' | 'transcript_path'>,
): Promise<number> {
  // Deduplicate concurrent calls (budget + todayCost widgets render in same Promise.all),
  // which all pass the stdin of the one render.
  if (pendingRecordDaily) return pendingRecordDaily;
  pendingRecordDaily = recordCostAndGetDailyImpl(
    stdin.session_id || 'default',
    stdin.cost?.total_cost_usd ?? 0,
    stdin.transcript_path,
    countStart(stdin.cost?.total_duration_ms),
  );
  try {
    return await pendingRecordDaily;
  } finally {
    pendingRecordDaily = null;
  }
}

/**
 * When the count this render reports started, or undefined if that is unknown.
 * From when the process started, right after Claude Code sent the figures: by now it may have waited
 * for an API. The mod's duration counts from the session's first start and does not show a restart.
 */
function countStart(durationMs: number | undefined): number | undefined {
  if (durationMs === undefined || resolveRenderMode(process.env).fromMod) return undefined;
  return Math.round(performance.timeOrigin - durationMs);
}

/** The count with the highest cost, of equal ones the last to spend */
function highestCount(state: BudgetState, keys: string[]): string {
  return keys.reduce((a, b) => (state.sessions[b] >= state.sessions[a] ? b : a));
}

/**
 * Which of a tracked session's counts (keys of `state.sessions`) a render belongs to: a new key for
 * one not seen yet, null when it cannot be told.
 */
function findCount(
  state: BudgetState,
  keys: string[],
  sessionId: string,
  sessionCost: number,
  start: number | undefined,
): string | null {
  const highest = highestCount(state, keys);
  // Without a start, only clear while the count that spent last has not fallen behind another
  if (start === undefined) return highest === keys[keys.length - 1] ? highest : null;

  const same = keys.find((key) => Math.abs((state.starts?.[key] ?? NaN) - start) < SAME_START_MS);
  if (same) return same;

  // Nothing to compare with yet: a lower cost may just be late
  if (state.starts?.[highest] === undefined) return sessionCost >= state.sessions[highest] ? highest : null;

  return `${sessionId}@${start}`;
}

async function recordCostAndGetDailyImpl(
  sessionId: string,
  sessionCost: number,
  transcriptPath: string | undefined,
  start: number | undefined,
): Promise<number> {
  const state = await loadBudgetState();

  const keys = Object.keys(state.sessions).filter((key) => key === sessionId || key.startsWith(`${sessionId}@`));
  const isTracked = keys.length > 0;

  // Skip zero-cost sessions to prevent unbounded map growth
  if (!isTracked && sessionCost <= 0) return state.dailyTotal;

  const key = isTracked ? findCount(state, keys, sessionId, sessionCost, start) : sessionId;
  if (key === null) return state.dailyTotal;

  let lastSeen: number | null = state.sessions[key];
  if (!isTracked) {
    lastSeen = await getInheritedCost(sessionCost, transcriptPath);
  } else if (lastSeen === undefined) {
    // Closed and opened again, a session goes on from a cost no lower than any seen: only the rest is
    // new, and the closed count has spent it too, should a render of it still come. From a lower cost
    // it started over and adds nothing yet: it renders on opening, before it spends, and a render too
    // late to be told from one must not add the whole cost again.
    const highest = highestCount(state, keys);
    lastSeen = state.sessions[highest];
    state.sessions[highest] = Math.max(lastSeen, sessionCost);
  }
  if (lastSeen === null) return state.dailyTotal;

  const delta = Math.max(0, sessionCost - lastSeen);
  const isNewStart = start !== undefined && state.starts?.[key] === undefined;

  // Skip save when nothing changed. A new count is saved even so: what told its inherited
  // cost apart (a fork has no transcript yet) is gone by the next render.
  if (delta === 0 && key in state.sessions && !isNewStart) return state.dailyTotal;

  state.dailyTotal += delta;
  // Re-inserted, so key order is by last spending: a new day keeps the newest sessions
  delete state.sessions[key];
  state.sessions[key] = sessionCost;
  if (isNewStart) state.starts = { ...state.starts, [key]: start };

  // Save asynchronously (don't block rendering)
  saveBudgetState(state).catch(() => {});

  return state.dailyTotal;
}
