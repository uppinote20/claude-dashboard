/**
 * Text width in terminal columns, and laying out the status line to fit the terminal.
 * Claude Code cuts a row that is too long with `…`, which hides the widgets at its end.
 * The character widths were measured against that cut-off.
 * @handbook 5.6-terminal-width
 * @tested scripts/__tests__/text-width.test.ts
 */

import { CSI, OSC } from '../mod/ansi.js';
import { readClaudeSettings } from './claude-settings.js';

const ZERO_WIDTH = /[\p{M}\u200b-\u200d\u2060\ufeff]/u;
const WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6\u{20000}-\u{3fffd}]|\p{Emoji_Presentation}/u;
/** Asks for the emoji form of the character before it, which takes two columns. */
const EMOJI_VARIATION = '\ufe0f';

export function displayWidth(text: string): number {
  let width = 0;
  let last = 0;
  for (const ch of text.replace(OSC, '').replace(CSI, '')) {
    if (ch === EMOJI_VARIATION && last === 1) {
      width += 1;
      last = 2;
    } else if (!ZERO_WIDTH.test(ch)) {
      last = WIDE.test(ch) ? 2 : 1;
      width += last;
    }
  }
  return width;
}

/** Room for the status line in the terminal */
export interface StatusLineSpace {
  /** Columns a row can use */
  columns: number;
  /** Rows Claude Code shows; it drops the ones after them */
  rows: number;
}

/**
 * The space Claude Code gives the status line, or undefined when it did not pass the terminal
 * size (older versions). The column rule is documented. The row rule is measured (2.1.357, the
 * fullscreen renderer; the classic one shows more, and a script cannot tell which one runs).
 */
export async function statusLineSpace(
  env: Record<string, string | undefined> = process.env
): Promise<StatusLineSpace | undefined> {
  const [columns, lines] = [Number(env.COLUMNS), Number(env.LINES)];
  if (!(columns > 0 && lines > 0)) return undefined;
  const statusLine = (await readClaudeSettings())?.statusLine as { padding?: unknown } | undefined;
  const padding = Number(statusLine?.padding) || 0;
  return { columns: columns - 4 - 2 * padding, rows: Math.floor(lines / 2) - 5 };
}

/**
 * Break a line's widgets into rows of at most `columns`, only between widgets; one that is wider
 * gets a row of its own. After `maxRows` the rest stays on the last row, where Claude Code cuts it.
 */
function breakLine(outputs: string[], separator: string, columns: number, maxRows: number): string[] {
  const rows: string[] = [];
  for (const output of outputs) {
    const joined = rows.at(-1) + separator + output;
    if (rows.length > 0 && (rows.length >= maxRows || displayWidth(joined) <= columns)) {
      rows[rows.length - 1] = joined;
    } else {
      rows.push(output);
    }
  }
  return rows;
}

/**
 * Lay out lines of widget outputs as rows. Every line keeps at least one row, as without
 * breaking; only rows left over after that go to lines that need more, top to bottom.
 */
export function layOutLines(
  lines: string[][],
  separator: string,
  { columns, rows }: StatusLineSpace = { columns: Infinity, rows: Infinity }
): string[] {
  const filled = lines.filter((outputs) => outputs.length > 0);
  let spare = rows - filled.length;
  return filled.flatMap((outputs) => {
    const broken = breakLine(outputs, separator, columns, 1 + spare);
    spare -= broken.length - 1;
    return broken;
  });
}
