/**
 * Builds the statusLine-shaped stdin JSON from what the mod API exposes, so the mod can run
 * the unchanged renderer (dist/index.js). Pure and Node-free: bundled into dist/mod.js.
 * @handbook 9.1-mod-renderer-subprocess
 * @tested scripts/__tests__/mod-stdin-builder.test.ts
 */
import type { StdinInput } from '../types.js';

export interface ModRateLimit {
  kind: string;
  percentUsed: number;
  resetsAt?: string;
}

export interface ModSnapshot {
  sessionId: string;
  model: string;
  cwd: string;
  root?: string;
  version?: string;
  transcriptPath?: string;
  context?: { tokens?: number; window: number; percent?: number };
  /** `context.breakdown` of `$.session.usage({ breakdown })`, read for the pane's dashboard; the band passes its window only */
  contextBreakdown?: ModContextBreakdown;
  rateLimits: ModRateLimit[];
  costUsd?: number;
  /** Session start (epoch ms) from `$.session.usage().startedAt` */
  startedAt?: number;
  /** Effort of the main loop's last request (`turn.step`); unknown before the first one */
  effort?: string;
  /** `$.session.usage().promptCache` (Claude Code ≥ 2.1.333); carries no hit ratio or miss count */
  promptCache?: ModPromptCache;
}

export interface ModContextBreakdown {
  /** The window Claude Code measures against: the auto-compact one, or the model's when that is off */
  rawMaxTokens: number;
  /** An estimate, known before the first response too */
  totalTokens: number;
  /** The rows of /context; `kind` tells content from free space, reserve and schemas loaded on demand */
  categories: ReadonlyArray<{ id?: string; tokens: number; kind: string }>;
}

export interface ModPromptCache {
  isWarm: boolean;
  /** Epoch ms; stdin's `expires_at` is in seconds */
  expiresAt?: number;
  ttl?: string;
}

type Window = 'five_hour' | 'seven_day' | 'spend_limit';

// Model-scoped weekly buckets (opus/sonnet/fable) are not the unified windows stdin carries.
const MODEL_SCOPED = /opus|sonnet|fable/i;

export function windowForKind(kind: string): Window | null {
  if (MODEL_SCOPED.test(kind)) return null;
  if (/^(five_hour|5h|session)$/i.test(kind)) return 'five_hour';
  if (/^(seven_day|7d|weekly)$/i.test(kind)) return 'seven_day';
  if (/^spend_limit$/i.test(kind)) return 'spend_limit';
  return null;
}

function rateLimitsFrom(list: ModRateLimit[]): StdinInput['rate_limits'] {
  const out: NonNullable<StdinInput['rate_limits']> = {};
  for (const rl of list) {
    const window = windowForKind(rl.kind);
    const resetsMs = rl.resetsAt ? Date.parse(rl.resetsAt) : NaN;
    if (!window || Number.isNaN(resetsMs)) continue;
    out[window] = { used_percentage: rl.percentUsed, resets_at: Math.floor(resetsMs / 1000) };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function promptCacheFrom({ isWarm, expiresAt, ttl }: ModPromptCache, now: number): NonNullable<StdinInput['prompt_cache']> {
  return {
    // Ticker renders reuse the last reading, which may have expired since.
    warm: isWarm && (expiresAt ?? 0) > now,
    // The mod API has no such flag. A cache that was never written has no expiry, so the
    // widgets stay hidden instead of showing a provider without caching as cold.
    caching_observed: expiresAt !== undefined,
    ttl,
    expires_at: expiresAt === undefined ? null : Math.floor(expiresAt / 1000),
  };
}

/**
 * The breakdown's window is the statusLine's; the plain figures use the model's full one. Their
 * percentage is left out with it: the context widget works it out from the exact window.
 */
function contextFrom({ context, contextBreakdown }: ModSnapshot): NonNullable<ModSnapshot['context']> {
  if (!contextBreakdown) return context ?? { window: 0 };
  return { tokens: context?.tokens ?? contextBreakdown.totalTokens, window: contextBreakdown.rawMaxTokens };
}

export function buildStdin(s: ModSnapshot, now: number = Date.now()): StdinInput {
  const context = contextFrom(s);
  const percent = context.percent ?? null;
  const stdin: StdinInput = {
    session_id: s.sessionId,
    model: { id: s.model, display_name: s.model },
    workspace: { current_dir: s.cwd, ...(s.root ? { project_dir: s.root } : {}) },
    context_window: {
      total_input_tokens: context.tokens ?? 0,
      total_output_tokens: 0,
      context_window_size: context.window,
      used_percentage: percent,
      remaining_percentage: percent === null ? null : 100 - percent,
      current_usage: null,
      breakdown: s.contextBreakdown?.categories
        .filter((c) => c.kind === 'used' && c.tokens > 0)
        .map(({ id, tokens }) => ({ id, tokens })),
    },
    cost: { total_cost_usd: s.costUsd ?? 0 },
  };
  // Without it, clock widgets fall back to a session file started at the first mod render,
  // which understates elapsed time and inflates session averages against cumulative cost.
  if (s.startedAt !== undefined && now >= s.startedAt) {
    stdin.cost.total_duration_ms = now - s.startedAt;
  }
  if (s.version) stdin.version = s.version;
  if (s.transcriptPath) stdin.transcript_path = s.transcriptPath;
  if (s.effort) stdin.effort = { level: s.effort };
  if (s.promptCache) stdin.prompt_cache = promptCacheFrom(s.promptCache, now);
  const rateLimits = rateLimitsFrom(s.rateLimits);
  if (rateLimits) stdin.rate_limits = rateLimits;
  return stdin;
}
