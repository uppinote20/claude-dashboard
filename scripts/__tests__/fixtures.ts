/**
 * Shared test fixtures for widget and formatter tests.
 * Values match en.json locale to keep tests consistent with production.
 * @handbook 8.2-test-data-pattern
 */

import { execFileSync } from 'child_process';
import { chmodSync, mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { vi } from 'vitest';
import type { Translations, Config, StdinInput, UsageLimits, WidgetContext } from '../types.js';
import { PER_REQUEST_AUTH_ENV } from '../utils/provider.js';

export const MOCK_TRANSLATIONS: Translations = {
  model: { opus: 'Opus', sonnet: 'Sonnet', haiku: 'Haiku' },
  labels: { '5h': '5h', '7d': '7d', '7d_all': '7d', '7d_sonnet': '7d-S', '7d_fable': '7d-F', spend: 'Spend', '1m': '1m' },
  time: { days: 'd', hours: 'h', minutes: 'm', seconds: 's' },
  errors: { no_context: 'No context yet' },
  widgets: {
    tools: 'Tools',
    done: 'done',
    running: 'running',
    agent: 'Agent',
    todos: 'Todos',
    claudeMd: 'CLAUDE.md',
    agentsMd: 'AGENTS.md',
    addedDirs: '+Dirs',
    rules: 'Rules',
    mcps: 'MCP',
    hooks: 'Hooks',
    burnRate: 'Rate',
    cache: 'Cache',
    toLimit: 'to',
    pace: 'Pace',
    draft: 'draft',
    forecast: 'Forecast',
    budget: 'Budget',
    performance: 'Perf',
    tokenBreakdown: 'Tokens',
    todayCost: 'Today',
    apiDuration: 'API',
    peakHours: 'Peak',
    offPeak: 'Off-Peak',
    tokenSpeedLast: 'last',
    cacheMiss: 'miss',
    toRecache: 'to re-cache',
    cacheCauses: { tools_changed: 'tools changed', ttl_expired_5m: '5m expired' },
  },
  checkUsage: {
    title: 'CLI Usage Dashboard',
    recommendation: 'Recommendation',
    lowestUsage: 'Lowest usage',
    used: 'used',
    notInstalled: 'not installed',
    errorFetching: 'Error fetching data',
    noData: 'No usage data available',
  },
  paneViews: {
    turns: 'Turns',
    agents: 'Agents',
    files: 'Files',
    todos: 'Todos',
    errors: 'Errors',
    background: 'Background',
    emptyTurns: 'No prompts yet',
    emptyAgents: 'No subagents in this session',
    emptyFiles: 'No files written yet',
    emptyTodos: 'No todo list yet',
    emptyTodosHint: 'Newer models need CLAUDE_CODE_ENABLE_TODO_TOOLS=1',
    emptyErrors: 'No failed tools',
    emptyBackground: 'No background jobs',
    noTranscript: 'Transcript not available yet',
    running: 'running',
    done: 'done',
    stale: 'stale',
    main: 'main',
    agentsSuffix: 'agents',
  },
  overview: {
    usage: 'USAGE',
    context: 'CONTEXT',
    cost: 'COST',
    session: 'SESSION',
    usageUnavailable: 'Usage data unavailable',
  },
  contextParts: {
    messages: 'Messages',
    prompt: 'Prompt',
    tools: 'Tools',
    mcp: 'MCP',
    memory: 'Memory',
    skills: 'Skills',
    agents: 'Agents',
    other: 'Other',
  },
};

export const MOCK_CONFIG: Config = {
  language: 'en',
  plan: 'max',
  displayMode: 'compact',
  cache: { ttlSeconds: 60 },
};

export const MOCK_STDIN: StdinInput = {
  model: { id: 'claude-sonnet-3.5', display_name: 'Claude 3.5 Sonnet' },
  workspace: { current_dir: '/test/project' },
  context_window: {
    total_input_tokens: 5000,
    total_output_tokens: 2000,
    context_window_size: 200000,
    current_usage: {
      input_tokens: 5000,
      output_tokens: 2000,
      cache_creation_input_tokens: 1000,
      cache_read_input_tokens: 500,
    },
  },
  cost: { total_cost_usd: 0.75 },
  session_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
};

/** Fixed clock for tests that place rate limit windows in time. */
export const NOW = Date.parse('2026-12-23T12:00:00Z');

/** A usage window that resets `hoursToReset` hours after NOW. */
export const limitAt = (utilization: number, hoursToReset: number) => ({
  utilization,
  resets_at: new Date(NOW + hoursToReset * 3_600_000).toISOString(),
});

/** A widget context with these rate limits; null for none known. */
export const limitsCtx = (limits: Partial<UsageLimits> | null): WidgetContext => ({
  stdin: MOCK_STDIN,
  config: MOCK_CONFIG,
  translations: MOCK_TRANSLATIONS,
  rateLimits: limits && { five_hour: null, seven_day: null, seven_day_sonnet: null, ...limits },
});

/** Keep a contributor's own provider and auth out of tests; undo with vi.unstubAllEnvs(). */
export function stubSubscriptionEnv(): void {
  for (const name of ['ANTHROPIC_BASE_URL', ...PER_REQUEST_AUTH_ENV]) vi.stubEnv(name, '');
}

/** Run git in a test repository, with an identity to commit as. */
export function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
}

/** Put a git that takes `seconds` to answer first on PATH; undo with vi.unstubAllEnvs(). */
export function stubSlowGit(binDir: string, seconds: number): void {
  const real = execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim();
  mkdirSync(binDir, { recursive: true });
  writeFileSync(join(binDir, 'git'), `#!/bin/sh\nsleep ${seconds}\nexec ${real} "$@"\n`);
  chmodSync(join(binDir, 'git'), 0o755);
  vi.stubEnv('PATH', `${binDir}:${process.env.PATH}`);
}

/** Rendered text without ANSI color codes. */
export function stripAnsi(s: string): string {
  return s.replace(/\x1b\[[0-9;]*m/g, '');
}
