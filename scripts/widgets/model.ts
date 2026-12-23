/**
 * Model widget - displays current Claude model name and version with effort level and fast mode
 * e.g. "Opus 5.5(M) ↯"; the version is parsed from display_name (parseModelName also reads
 * id-shaped names, but the widget itself only ever passes display_name)
 * @handbook 2.1-naming-conventions
 *
 * Effort level: Shown for Opus, Sonnet, and Fable (MAX/X/H/M/L), hidden for Haiku
 * Fast mode: Opus-only feature (Opus 5 / 4.8), indicated by ↯ symbol
 *
 * Data sources, in order: the live `effort.level` / `fast_mode` fields on stdin
 * (Claude Code ≥ 2.1.25x — reflect mid-session `/effort`, `--effort`, session-only
 * picks, and the default-effort hold on Fable 5 / Opus 4.8), then settings.json
 * for older Claude Code versions that don't send them and for mod renders before the
 * session's first request (the mod reads effort from `turn.step`).
 * @handbook 3.3-widget-data-sources
 * @tested scripts/__tests__/widgets.test.ts
 * @tested scripts/__tests__/model-settings.test.ts
 */

import { readClaudeSettings, normalizeModelId } from '../utils/claude-settings.js';
import type { Widget } from './base.js';
import type { WidgetContext, ModelData, EffortLevel } from '../types.js';
import { RESET, getTheme } from '../utils/colors.js';
import { ICON } from '../utils/emoji.js';
import { parseModelName } from '../utils/formatters.js';
import { isZaiProvider } from '../utils/provider.js';

/**
 * Effort badge labels, ordered high→low. An explicit map (not `effortLevel[0]`)
 * because 'max' and 'medium' both start with 'M'. Typing it as
 * Record<EffortLevel, string> makes the compiler require a label for every tier,
 * so a newly added EffortLevel can't silently render a wrong/blank badge.
 */
const EFFORT_BADGE: Record<EffortLevel, string> = {
  max: 'MAX',
  xhigh: 'X',
  high: 'H',
  medium: 'M',
  low: 'L',
};

/** Valid effort tiers, derived from the badge map so the two never drift. */
const EFFORT_LEVELS = new Set<string>(Object.keys(EFFORT_BADGE));

function isEffortLevel(value: unknown): value is EffortLevel {
  return typeof value === 'string' && EFFORT_LEVELS.has(value);
}

interface ModelSettings {
  effortLevel: EffortLevel;
  fastMode: boolean;
}

/** Default effort by family, newest first: the first entry at or below the model's version applies. */
const DEFAULT_EFFORT: Record<string, ReadonlyArray<{ since: readonly [number, number]; effort: EffortLevel }>> = {
  Fable: [{ since: [5, 2], effort: 'medium' }],
  Opus: [
    { since: [5, 5], effort: 'medium' },
    { since: [4, 8], effort: 'high' },
    { since: [4, 7], effort: 'xhigh' },
  ],
  Sonnet: [{ since: [5, 5], effort: 'medium' }],
};

/**
 * Claude Code's own default effort per model, used only when neither stdin, the
 * `CLAUDE_CODE_EFFORT_LEVEL` override nor settings.json names a level.
 * Source: "Adjust effort level" in code.claude.com/docs/en/model-config.
 */
export function getDefaultEffort(modelId: string): EffortLevel {
  const { family, version } = parseModelName(modelId);
  if (!version) return 'high';
  const [major, minor = 0] = version.split('.').map(Number);
  const match = DEFAULT_EFFORT[family]?.find(
    ({ since }) => major > since[0] || (major === since[0] && minor >= since[1])
  );
  return match?.effort ?? 'high';
}

/** The validated `effortLevel` of one `modelSettings` entry, if it has one. */
function effortOf(perModel: unknown): EffortLevel | undefined {
  if (!perModel || typeof perModel !== 'object') return undefined;
  const candidate = (perModel as Record<string, unknown>).effortLevel;
  return isEffortLevel(candidate) ? candidate : undefined;
}

/**
 * Resolve the effort tier for `modelId` from a parsed settings.json.
 * `/effort` writes per-model values to `modelSettings[<model id>].effortLevel`
 * (the top-level `effortLevel` is the legacy global key and may hold a stale
 * value once per-model settings exist), so per-model wins, then top-level,
 * then the default. Claude Code ignores the user file's top-level key on exactly the
 * models that default to medium, so it is skipped for them too. Within `modelSettings`
 * an exact key wins over a suffix-normalized match, mirroring Claude Code's own lookup order.
 */
function resolveEffort(
  rawModelSettings: unknown,
  rawEffort: unknown,
  modelId: string,
  defaultEffort: EffortLevel
): EffortLevel {
  if (rawModelSettings && typeof rawModelSettings === 'object' && modelId) {
    const entries = rawModelSettings as Record<string, unknown>;
    const exact = effortOf(entries[modelId]);
    if (exact) return exact;
    const wanted = normalizeModelId(modelId);
    for (const [key, perModel] of Object.entries(entries)) {
      if (normalizeModelId(key) !== wanted) continue;
      const candidate = effortOf(perModel);
      if (candidate) return candidate;
    }
  }
  return isEffortLevel(rawEffort) && defaultEffort !== 'medium' ? rawEffort : defaultEffort;
}

async function getModelSettings(modelId: string): Promise<ModelSettings> {
  const defaultEffort = getDefaultEffort(modelId);
  // Same precedence as Claude Code: a valid env override beats settings.json
  const envEffort = process.env.CLAUDE_CODE_EFFORT_LEVEL;
  const envOverride = isEffortLevel(envEffort) ? envEffort : undefined;
  const settings = await readClaudeSettings();

  return {
    effortLevel: envOverride ?? (settings
      ? resolveEffort(settings.modelSettings, settings.effortLevel, modelId, defaultEffort)
      : defaultEffort),
    fastMode: settings?.fastMode === true,
  };
}

export const modelWidget: Widget<ModelData> = {
  id: 'model',
  name: 'Model',

  async getData(ctx: WidgetContext): Promise<ModelData | null> {
    const { model, effort, fast_mode } = ctx.stdin;
    const modelId = model?.id || '';

    // Live session values win: Claude Code sends what the session is actually
    // using, which settings.json can't know (session-only /effort picks,
    // --effort, CLAUDE_CODE_EFFORT_LEVEL applied upstream, default-effort hold).
    const liveEffort = isEffortLevel(effort?.level) ? effort.level : undefined;
    const liveFastMode = typeof fast_mode === 'boolean' ? fast_mode : undefined;

    if (liveEffort !== undefined && liveFastMode !== undefined) {
      return {
        id: modelId,
        displayName: model?.display_name || '-',
        effortLevel: liveEffort,
        fastMode: liveFastMode,
      };
    }

    const settings = await getModelSettings(modelId);
    return {
      id: modelId,
      displayName: model?.display_name || '-',
      effortLevel: liveEffort ?? settings.effortLevel,
      fastMode: liveFastMode ?? settings.fastMode,
    };
  },

  render(data: ModelData): string {
    // Version is shown so sessions still on an older release stand out (#98).
    // Badges key off the family alone, so the version never changes them.
    const { family, version } = parseModelName(data.displayName);
    const name = version ? `${family} ${version}` : family;
    const icon = isZaiProvider() ? ICON.orangeCircle : '◆';

    // Effort badge shown for Opus/Sonnet/Fable; Haiku has no effort tier
    const supportsEffort = family === 'Opus' || family === 'Sonnet' || family === 'Fable';
    const effortSuffix = supportsEffort ? `(${EFFORT_BADGE[data.effortLevel]})` : '';

    // Fast mode indicator (Opus-only: Opus 5 / 4.8)
    const fastIndicator = family === 'Opus' && data.fastMode ? ' ↯' : '';

    return `${getTheme().model}${icon} ${name}${effortSuffix}${fastIndicator}${RESET}`;
  },
};
