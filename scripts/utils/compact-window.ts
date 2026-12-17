/**
 * The auto-compact window the user configured, if any, as a hint for the context widget's
 * denominator. Precedence follows Claude Code: CLAUDE_CODE_AUTO_COMPACT_WINDOW, then
 * `modelSettings[<model id>].autoCompactWindow` (what `/autocompact` writes), then the
 * top-level `autoCompactWindow` in settings.json. A `--autocompact` flag is invisible here.
 * @handbook 3.3-widget-data-sources
 * @tested scripts/__tests__/compact-window.test.ts
 */

import { readClaudeSettings, normalizeModelId } from './claude-settings.js';

/**
 * Parse a stored window size: a token count (`200000`), or with a `k`/`M` suffix
 * (`500k`, `1M`). A bare number is tokens, as the env var reads it.
 */
export function parseWindowSize(value: unknown): number | undefined {
  let size = typeof value === 'number' ? value : Number.NaN;
  const match = typeof value === 'string' ? /^\s*(\d+(?:\.\d+)?)\s*([km]?)\s*$/i.exec(value) : null;
  if (match) size = Number(match[1]) * ({ k: 1_000, m: 1_000_000 }[match[2].toLowerCase()] ?? 1);
  return Number.isFinite(size) && size > 0 ? Math.round(size) : undefined;
}

export async function getConfiguredCompactWindow(modelId: string): Promise<number | undefined> {
  const fromEnv = parseWindowSize(process.env.CLAUDE_CODE_AUTO_COMPACT_WINDOW);
  if (fromEnv) return fromEnv;

  const settings = await readClaudeSettings();
  if (!settings) return undefined;
  const { modelSettings } = settings;
  if (modelSettings && typeof modelSettings === 'object' && modelId) {
    const wanted = normalizeModelId(modelId);
    for (const [key, perModel] of Object.entries(modelSettings as Record<string, unknown>)) {
      if (normalizeModelId(key) !== wanted || !perModel || typeof perModel !== 'object') continue;
      const size = parseWindowSize((perModel as Record<string, unknown>).autoCompactWindow);
      if (size) return size;
    }
  }
  return parseWindowSize(settings.autoCompactWindow);
}
