/**
 * Claude Code's settings.json, parsed once per change. The model widget (effort, fast mode)
 * and the context widget (auto-compact window) both read it, so they share one cache.
 * @handbook 3.3-widget-data-sources
 * @tested scripts/__tests__/model-settings.test.ts
 * @tested scripts/__tests__/compact-window.test.ts
 */

import { readFile, stat } from 'fs/promises';
import { join } from 'path';
import { getClaudeConfigDir } from './config-dir.js';

export type ClaudeSettings = Record<string, unknown>;

/**
 * Path is part of the cache key because CLAUDE_CONFIG_DIR can switch
 * mid-process and mtime alone can collide across directories.
 */
let settingsCache: { path: string; mtime: number; settings: ClaudeSettings | null } | null = null;

/** settings.json, or null when it is missing or not a JSON object. */
export async function readClaudeSettings(): Promise<ClaudeSettings | null> {
  const settingsPath = join(getClaudeConfigDir(), 'settings.json');
  try {
    const { mtimeMs } = await stat(settingsPath);
    if (settingsCache?.path !== settingsPath || settingsCache.mtime !== mtimeMs) {
      let settings: ClaudeSettings | null = null;
      try {
        const parsed = JSON.parse(await readFile(settingsPath, 'utf-8'));
        if (parsed && typeof parsed === 'object') settings = parsed;
      } catch {
        // Malformed settings.json: cached as null until it changes.
      }
      settingsCache = { path: settingsPath, mtime: mtimeMs, settings };
    }
    return settingsCache.settings;
  } catch {
    // No settings.json: callers fall back to their defaults.
    settingsCache = null;
    return null;
  }
}

/**
 * Claude Code keys `modelSettings` by the model id with the `[1m]` context-window
 * suffix stripped (and compares case-insensitively), while the status line's
 * `model.id` keeps that suffix for 1M-context sessions — so both sides are
 * normalized the same way before they're compared.
 */
export function normalizeModelId(modelId: string): string {
  return modelId.replace(/\[1m\]$/i, '').toLowerCase();
}

export function clearClaudeSettingsCacheForTest(): void {
  settingsCache = null;
}
