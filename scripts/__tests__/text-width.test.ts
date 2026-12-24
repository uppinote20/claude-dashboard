/**
 * @handbook 8.1-test-structure
 * @covers scripts/utils/text-width.ts
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm, writeFile } from 'fs/promises';
import path from 'path';
import os from 'os';
import { displayWidth, layOutLines, statusLineSpace } from '../utils/text-width.js';
import { clearClaudeSettingsCacheForTest } from '../utils/claude-settings.js';
import { osc8Link } from '../utils/formatters.js';
import { ICON } from '../utils/emoji.js';

describe('displayWidth', () => {
  // Expected widths were read off Claude Code 2.1.357, by where it cuts a row with `…`.
  it.each([
    ['ascii', 'Opus 5.6', 8],
    ['hangul and CJK', '한글中', 6],
    ['bars, arrows and marks', '█░│·›◆✓⇡…', 9],
    ['emoji without a variation selector', '🏆⏰', 4],
    ['color codes', '\x1b[38;5;1mab\x1b[0m', 2],
    ['a link', osc8Link('https://example.com/a', 'ab'), 2],
    ['a combining mark', 'e\u0301', 1],
    ['nothing', '', 0],
  ])('%s', (_name, text, width) => {
    expect(displayWidth(text)).toBe(width);
  });

  it('counts every icon as two columns, narrow base character or not', () => {
    for (const [name, icon] of Object.entries(ICON)) expect([name, displayWidth(icon)]).toEqual([name, 2]);
  });
});

describe('statusLineSpace', () => {
  let configDir: string;
  beforeEach(async () => {
    configDir = await mkdtemp(path.join(os.tmpdir(), 'cd-text-width-'));
    vi.stubEnv('CLAUDE_CONFIG_DIR', configDir);
    clearClaudeSettingsCacheForTest();
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    clearClaudeSettingsCacheForTest();
    await rm(configDir, { recursive: true, force: true });
  });
  const settings = (value: unknown) => writeFile(path.join(configDir, 'settings.json'), JSON.stringify(value));

  it('leaves Claude Code its four columns and its share of the rows', async () => {
    expect(await statusLineSpace({ COLUMNS: '80', LINES: '24' })).toEqual({ columns: 76, rows: 7 });
    expect(await statusLineSpace({ COLUMNS: '200', LINES: '50' })).toEqual({ columns: 196, rows: 20 });
  });

  it('subtracts the statusLine padding on both sides', async () => {
    await settings({ statusLine: { type: 'command', command: 'x', padding: 3 } });
    expect(await statusLineSpace({ COLUMNS: '80', LINES: '24' })).toEqual({ columns: 70, rows: 7 });
  });

  it('ignores a padding that is not a number', async () => {
    await settings({ statusLine: { padding: 'wide' } });
    expect((await statusLineSpace({ COLUMNS: '80', LINES: '24' }))?.columns).toBe(76);
  });

  it.each([[{}], [{ COLUMNS: '80' }], [{ COLUMNS: '', LINES: '24' }], [{ COLUMNS: 'x', LINES: '24' }], [{ COLUMNS: '0', LINES: '0' }]])(
    'is unknown for %o',
    async (env) => {
      expect(await statusLineSpace(env)).toBeUndefined();
    }
  );
});

describe('layOutLines', () => {
  const lay = (lines: string[][], columns: number, rows = 99) => layOutLines(lines, ' | ', { columns, rows });

  it('keeps one row per line without a known size, and drops empty lines', () => {
    expect(layOutLines([['a', 'b'], [], ['c']], ' | ')).toEqual(['a | b', 'c']);
    expect(lay([['a', 'b'], [], ['c']], 80)).toEqual(['a | b', 'c']);
  });

  it('breaks between widgets, exactly where the row would get too wide', () => {
    expect(lay([['aaa', 'bbb', 'ccc']], 15)).toEqual(['aaa | bbb | ccc']);
    expect(lay([['aaa', 'bbb', 'ccc']], 14)).toEqual(['aaa | bbb', 'ccc']);
    expect(lay([['한글', 'b']], 8)).toEqual(['한글 | b']);
    expect(lay([['한글', 'b']], 7)).toEqual(['한글', 'b']);
  });

  it('never cuts a widget: one that is too wide gets its own row', () => {
    expect(lay([['a', 'much too wide', 'b']], 5)).toEqual(['a', 'much too wide', 'b']);
    expect(lay([['a', 'b']], -2)).toEqual(['a', 'b']);
  });

  it('spends spare rows from the top and keeps a row for every line', () => {
    const lines = [['aaa', 'bbb', 'ccc'], ['ddd', 'eee'], ['fff']];
    expect(lay(lines, 3, 6)).toEqual(['aaa', 'bbb', 'ccc', 'ddd', 'eee', 'fff']);
    // One short: the second line gives up its extra row and is left for Claude Code to cut.
    expect(lay(lines, 3, 5)).toEqual(['aaa', 'bbb', 'ccc', 'ddd | eee', 'fff']);
    expect(lay(lines, 3, 4)).toEqual(['aaa', 'bbb | ccc', 'ddd | eee', 'fff']);
  });

  it('is the unbroken layout when there are no spare rows', () => {
    const lines = [['aaa', 'bbb'], ['ccc', 'ddd']];
    for (const rows of [2, 1, -3]) expect(lay(lines, 3, rows)).toEqual(layOutLines(lines, ' | '));
  });
});
