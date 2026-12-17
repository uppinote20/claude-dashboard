/**
 * @covers scripts/utils/compact-window.ts
 * @covers scripts/utils/claude-settings.ts
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import {
  parseWindowSize,
  getConfiguredCompactWindow,
} from '../utils/compact-window.js';
import { clearClaudeSettingsCacheForTest } from '../utils/claude-settings.js';

describe('parseWindowSize', () => {
  it.each([
    [200000, 200000],
    ['200000', 200000],
    ['500k', 500000],
    ['500K', 500000],
    ['1M', 1000000],
    ['1.5m', 1500000],
  ])('parses %s', (input, expected) => {
    expect(parseWindowSize(input)).toBe(expected);
  });

  it.each([undefined, null, '', 'auto', '-5', 0, -1, Number.NaN, {}])('rejects %s', (input) => {
    expect(parseWindowSize(input)).toBeUndefined();
  });
});

describe('getConfiguredCompactWindow', () => {
  let dir: string;

  function writeSettings(settings: unknown) {
    writeFileSync(join(dir, 'settings.json'), JSON.stringify(settings));
  }

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'compact-window-'));
    vi.stubEnv('CLAUDE_CONFIG_DIR', dir);
    vi.stubEnv('CLAUDE_CODE_AUTO_COMPACT_WINDOW', '');
    clearClaudeSettingsCacheForTest();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  it('returns undefined without settings.json or env', async () => {
    expect(await getConfiguredCompactWindow('claude-opus-5-5')).toBeUndefined();
  });

  it('reads the top-level autoCompactWindow', async () => {
    writeSettings({ autoCompactWindow: 200000 });
    expect(await getConfiguredCompactWindow('claude-opus-5-5')).toBe(200000);
  });

  it('prefers the per-model entry, matching ids without the [1m] suffix', async () => {
    writeSettings({
      autoCompactWindow: 200000,
      modelSettings: { 'claude-opus-5-5': { autoCompactWindow: 500000 } },
    });
    expect(await getConfiguredCompactWindow('claude-opus-5-5[1m]')).toBe(500000);
    expect(await getConfiguredCompactWindow('claude-sonnet-5-5')).toBe(200000);
  });

  it('lets the env var win over settings.json', async () => {
    writeSettings({ autoCompactWindow: 200000 });
    vi.stubEnv('CLAUDE_CODE_AUTO_COMPACT_WINDOW', '700k');
    expect(await getConfiguredCompactWindow('claude-opus-5-5')).toBe(700000);
  });

  it('returns undefined for unparseable settings.json', async () => {
    writeFileSync(join(dir, 'settings.json'), '{not json');
    expect(await getConfiguredCompactWindow('claude-opus-5-5')).toBeUndefined();
  });
});
