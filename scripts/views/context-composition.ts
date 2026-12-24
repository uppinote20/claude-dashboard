/**
 * What fills the context: a bar of the used tokens split by kind, largest first, and its legend.
 * The figures come from the mod (`context_window.breakdown`); statusLine input has none.
 * @handbook 9.6-pane-overview
 * @tested scripts/__tests__/context-composition.test.ts
 */

import type { Translations, WidgetContext } from '../types.js';
import { colorize, getTheme, type ThemeColors } from '../utils/colors.js';
import { formatTokens } from '../utils/formatters.js';
import { layOutLines } from '../utils/text-width.js';

type Part = keyof Translations['contextParts'];

/** Part by ContextCategoryId of the mod API; ids it adds later count as `other`. */
const PART_OF: Record<string, Part> = {
  messages: 'messages',
  system_prompt: 'prompt',
  system_tools: 'tools',
  mcp_tools: 'mcp',
  mcp_instructions: 'mcp',
  memory_files: 'memory',
  skills: 'skills',
  custom_agents: 'agents',
};

const COLOR_OF: Record<Part, keyof ThemeColors> = {
  messages: 'cyan',
  prompt: 'white',
  tools: 'yellow',
  mcp: 'magenta',
  memory: 'green',
  skills: 'blue',
  agents: 'red',
  other: 'gray',
};

/** Rows of at most `width` columns; none without figures. */
export function compositionRows(ctx: WidgetContext, width: number): string[] {
  const totals = new Map<Part, number>();
  for (const { id = '', tokens } of ctx.stdin.context_window.breakdown ?? []) {
    const part = PART_OF[id] ?? 'other';
    totals.set(part, (totals.get(part) ?? 0) + tokens);
  }
  const parts = [...totals].sort((a, b) => b[1] - a[1]);
  if (parts.length === 0) return [];

  // One cell each and a gap between them, which keeps them apart in the monochrome theme too. The
  // rest goes by share, and what rounding leaves over to the largest ones.
  const spare = width - (2 * parts.length - 1);
  const total = parts.reduce((sum, [, tokens]) => sum + tokens, 0);
  const shares = parts.map(([, tokens]) => Math.floor((tokens / total) * spare));
  const leftOver = spare - shares.reduce((sum, n) => sum + n, 0);

  const theme = getTheme();
  const bar = parts
    .map(([part], i) => colorize('█'.repeat(1 + shares[i] + (i < leftOver ? 1 : 0)), theme[COLOR_OF[part]]))
    .join(' ');
  const legend = parts.map(
    ([part, tokens]) =>
      `${colorize('■', theme[COLOR_OF[part]])} ${ctx.translations.contextParts[part]} ${colorize(formatTokens(tokens), theme.secondary)}`
  );
  return [bar, ...layOutLines([legend], '  ', { columns: width, rows: Infinity })];
}
