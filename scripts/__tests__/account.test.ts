/**
 * @handbook 8.1-test-structure
 * @covers scripts/widgets/account.ts
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdir, writeFile, rm, utimes } from 'fs/promises';
import path from 'path';
import os from 'os';
import type { WidgetContext, Config } from '../types.js';

const TEST_DIR = path.join(os.tmpdir(), 'claude-dashboard-account-test-' + process.pid);
const DEFAULT_CLAUDE_JSON = path.join(TEST_DIR, '.claude.json');

// Second account's config dir — .claude.json moves *inside* it
const ALT_CONFIG_DIR = path.join(TEST_DIR, '.claude-2');
const ALT_CLAUDE_JSON = path.join(ALT_CONFIG_DIR, '.claude.json');

vi.mock('os', async (importOriginal) => {
  const actual = await importOriginal<typeof import('os')>();
  return { ...actual, homedir: () => TEST_DIR };
});

function ctxWith(config: Partial<Config> = {}): WidgetContext {
  return { stdin: {}, config } as unknown as WidgetContext;
}

function claudeJson(email?: string): string {
  return JSON.stringify(email === undefined ? { projects: {} } : { oauthAccount: { emailAddress: email } });
}

async function loadWidget() {
  return (await import('../widgets/account.js')).accountWidget;
}

describe('accountWidget', () => {
  const originalConfigDir = process.env.CLAUDE_CONFIG_DIR;

  beforeEach(async () => {
    vi.resetModules();
    delete process.env.CLAUDE_CONFIG_DIR;
    await mkdir(ALT_CONFIG_DIR, { recursive: true });
    await writeFile(DEFAULT_CLAUDE_JSON, claudeJson('alice@example.com'));
    await writeFile(ALT_CLAUDE_JSON, claudeJson('Bob@Corp.com'));
  });

  afterEach(async () => {
    if (originalConfigDir === undefined) delete process.env.CLAUDE_CONFIG_DIR;
    else process.env.CLAUDE_CONFIG_DIR = originalConfigDir;
    await rm(TEST_DIR, { recursive: true, force: true });
  });

  it('shows the email local part of the default account', async () => {
    const widget = await loadWidget();
    expect(await widget.getData(ctxWith())).toEqual({ label: 'alice' });
  });

  it('follows CLAUDE_CONFIG_DIR to the second account', async () => {
    process.env.CLAUDE_CONFIG_DIR = ALT_CONFIG_DIR;
    const widget = await loadWidget();
    expect(await widget.getData(ctxWith())).toEqual({ label: 'Bob' });
  });

  it('does not serve the previous account after CLAUDE_CONFIG_DIR changes in-process', async () => {
    const widget = await loadWidget();
    expect(await widget.getData(ctxWith())).toEqual({ label: 'alice' });
    process.env.CLAUDE_CONFIG_DIR = ALT_CONFIG_DIR;
    expect(await widget.getData(ctxWith())).toEqual({ label: 'Bob' });
  });

  it('uses a configured alias, matching the email case-insensitively', async () => {
    process.env.CLAUDE_CONFIG_DIR = ALT_CONFIG_DIR;
    const widget = await loadWidget();
    const data = await widget.getData(ctxWith({ accountLabels: { 'bob@corp.COM': 'Work' } }));
    expect(data).toEqual({ label: 'Work' });
  });

  it('falls back to the local part when the alias is blank or for another email', async () => {
    const widget = await loadWidget();
    const labels = { 'alice@example.com': '  ', 'bob@corp.com': 'Work' };
    expect(await widget.getData(ctxWith({ accountLabels: labels }))).toEqual({ label: 'alice' });
  });

  it('re-reads after Claude Code rewrites .claude.json (e.g. /login)', async () => {
    const widget = await loadWidget();
    expect(await widget.getData(ctxWith())).toEqual({ label: 'alice' });
    await writeFile(DEFAULT_CLAUDE_JSON, claudeJson('carol@example.com'));
    const later = new Date(Date.now() + 5_000);
    await utimes(DEFAULT_CLAUDE_JSON, later, later);
    expect(await widget.getData(ctxWith())).toEqual({ label: 'carol' });
  });

  it('serves a fresh process from the file cache while .claude.json is unchanged', async () => {
    const pinned = new Date('2026-01-01T00:00:00Z');
    await utimes(DEFAULT_CLAUDE_JSON, pinned, pinned);
    expect(await (await loadWidget()).getData(ctxWith())).toEqual({ label: 'alice' });

    // New process (fresh module state); rewrite the content but keep the mtime,
    // so only a cache hit can still answer 'alice'
    vi.resetModules();
    await writeFile(DEFAULT_CLAUDE_JSON, claudeJson('carol@example.com'));
    await utimes(DEFAULT_CLAUDE_JSON, pinned, pinned);
    expect(await (await loadWidget()).getData(ctxWith())).toEqual({ label: 'alice' });
  });

  it('hides when .claude.json is missing', async () => {
    await rm(DEFAULT_CLAUDE_JSON);
    const widget = await loadWidget();
    expect(await widget.getData(ctxWith())).toBeNull();
  });

  it('hides when there is no OAuth account (API key / gateway users)', async () => {
    await writeFile(DEFAULT_CLAUDE_JSON, claudeJson());
    const widget = await loadWidget();
    expect(await widget.getData(ctxWith())).toBeNull();
  });

  it('hides instead of throwing on malformed JSON', async () => {
    await writeFile(DEFAULT_CLAUDE_JSON, '{"oauthAccount": ');
    const widget = await loadWidget();
    expect(await widget.getData(ctxWith())).toBeNull();
  });

  it('renders the id-card icon and truncates long labels', async () => {
    const widget = await loadWidget();
    const out = widget.render({ label: 'a-very-long-account-alias-name' }, ctxWith());
    expect(out).toContain('🪪');
    expect(out).toContain('a-very-long-account-…');
    expect(out).not.toContain('alias-name');
  });
});
