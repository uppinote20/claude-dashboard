/**
 * @handbook 8.1-test-structure
 * @covers scripts/views/context-composition.ts
 */
import { describe, it, expect } from 'vitest';
import { compositionRows } from '../views/context-composition.js';
import { displayWidth } from '../utils/text-width.js';
import type { StdinInput } from '../types.js';
import { MOCK_STDIN, limitsCtx, stripAnsi } from './fixtures.js';

const WIDTH = 46;
type Breakdown = StdinInput['context_window']['breakdown'];

function rows(breakdown: Breakdown): string[] {
  const stdin = { ...MOCK_STDIN, context_window: { ...MOCK_STDIN.context_window, breakdown } };
  return compositionRows({ ...limitsCtx(null), stdin }, WIDTH).map(stripAnsi);
}
/** Lengths of the bar's segments */
const segments = (bar: string) => bar.split(' ').map((s) => s.length);

describe('compositionRows', () => {
  it('splits the bar by share, largest first, and names the parts in that order', () => {
    const [bar, ...legend] = rows([
      { id: 'system_tools', tokens: 25_000 },
      { id: 'messages', tokens: 50_000 },
      { id: 'memory_files', tokens: 25_000 },
    ]);
    expect(segments(bar)).toEqual([22, 11, 11]);
    expect(legend).toEqual(['■ Messages 50K  ■ Tools 25K  ■ Memory 25K']);
  });

  it('counts MCP tools and their instructions as one part', () => {
    expect(rows([{ id: 'mcp_tools', tokens: 3_000 }, { id: 'mcp_instructions', tokens: 1_000 }])[1]).toBe('■ MCP 4.0K');
  });

  it('puts categories it does not know under Other', () => {
    expect(rows([{ id: 'from_a_later_version', tokens: 2_000 }, { tokens: 1_000 }])[1]).toBe('■ Other 3.0K');
  });

  it('fills the width exactly and keeps every part visible, however lopsided', () => {
    const ids = ['system_prompt', 'system_tools', 'mcp_tools', 'custom_agents', 'memory_files', 'skills', 'other'];
    const [bar, ...legend] = rows([{ id: 'messages', tokens: 900_000 }, ...ids.map((id) => ({ id, tokens: 10 }))]);
    expect(bar).toHaveLength(WIDTH);
    expect(segments(bar)).toHaveLength(8);
    expect(Math.min(...segments(bar))).toBe(1);
    expect(legend.join(' ').match(/■/g)).toHaveLength(8);
  });

  it('never draws a smaller part longer than a larger one', () => {
    // As seen in a new session: rounding once left the first segment shorter than the second.
    const [bar] = rows([26_000, 25_000, 9_900, 4_600, 4_500, 2_700].map((tokens, i) => ({
      id: ['memory_files', 'system_tools', 'skills', 'system_prompt', 'messages', 'custom_agents'][i], tokens,
    })));
    expect(bar).toHaveLength(WIDTH);
    expect(segments(bar)).toEqual([...segments(bar)].sort((a, b) => b - a));
  });

  it('wraps the legend between parts', () => {
    const out = rows(['messages', 'system_prompt', 'system_tools', 'memory_files', 'skills'].map((id) => ({ id, tokens: 10_000 })));
    expect(out.length).toBeGreaterThan(2);
    for (const row of out.slice(1)) {
      expect(displayWidth(row)).toBeLessThanOrEqual(WIDTH);
      expect(row.startsWith('■')).toBe(true);
    }
  });

  it('is empty without figures (older Claude Code)', () => {
    expect(rows(undefined)).toEqual([]);
    expect(rows([])).toEqual([]);
  });
});
