/**
 * What the git widgets show while git is too slow to answer. A file of its own: each case waits
 * out the widgets' real timeouts.
 * @handbook 8.1-test-structure
 * @covers scripts/widgets/project-info.ts
 * @covers scripts/widgets/tag-status.ts
 * @covers scripts/widgets/lines-changed.ts
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'fs';
import path from 'path';
import os from 'os';
import { clearGitCacheForTest, projectInfoWidget } from '../widgets/project-info.js';
import { clearTagCacheForTest, tagStatusWidget } from '../widgets/tag-status.js';
import { clearDiffCacheForTest, linesChangedWidget } from '../widgets/lines-changed.js';
import { FILE_CACHE_DIR } from '../utils/file-cache.js';
import type { WidgetContext } from '../types.js';
import { MOCK_CONFIG, MOCK_STDIN, MOCK_TRANSLATIONS, git, stubSlowGit } from './fixtures.js';

// Last known answers go to ~/.cache: keep them out of the real one
const HOME = vi.hoisted(() => `${process.env.TMPDIR ?? '/tmp'}/cd-git-widgets-home-${process.pid}`);
vi.mock('os', async (importOriginal) => {
  const actual = await importOriginal<typeof import('os')>();
  return { ...actual, homedir: () => HOME, default: { ...actual, homedir: () => HOME } };
});

let repo: string;

// A new process per render: module caches never outlive one
function render() {
  clearGitCacheForTest();
  clearTagCacheForTest();
  clearDiffCacheForTest();
  const ctx: WidgetContext = {
    stdin: { ...MOCK_STDIN, workspace: { current_dir: repo } },
    config: MOCK_CONFIG,
    translations: MOCK_TRANSLATIONS,
  };
  return Promise.all([projectInfoWidget.getData(ctx), tagStatusWidget.getData(ctx), linesChangedWidget.getData(ctx)]);
}

describe('git widgets while git is slow', () => {
  beforeEach(() => {
    repo = mkdtempSync(path.join(os.tmpdir(), 'cd-git-widgets-'));
    git(repo, 'init', '-b', 'main');
    git(repo, 'commit', '--allow-empty', '-m', 'one');
    git(repo, 'tag', 'v1.0.0');
    git(repo, 'commit', '--allow-empty', '-m', 'two');
    git(repo, 'remote', 'add', 'origin', 'https://user:s3cret-token@example.com/a/b.git');
    writeFileSync(path.join(repo, 'new.txt'), '1\n2\n');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(repo, { recursive: true, force: true });
    rmSync(HOME, { recursive: true, force: true });
  });

  it('keep what they showed before, without storing credentials', async () => {
    const before = await render();
    expect(before).toEqual([
      expect.objectContaining({ gitBranch: 'main*', remoteUrl: 'https://example.com/a/b/tree/main' }),
      { tags: [{ name: 'v1.0.0', count: 1 }] },
      { added: 2, removed: 0, untracked: 2 },
    ]);
    for (const file of readdirSync(FILE_CACHE_DIR)) {
      expect(readFileSync(path.join(FILE_CACHE_DIR, file), 'utf8')).not.toContain('s3cret-token');
    }

    stubSlowGit(path.join(HOME, 'bin'), 1.5);
    expect(await render()).toEqual(before);
  }, 20_000);

  it('show the branch even when there is nothing to fall back on', async () => {
    stubSlowGit(path.join(HOME, 'bin'), 1.5);
    const [project, tags, lines] = await render();
    expect(project?.gitBranch).toBe('main');
    expect(tags).toBeNull();
    expect(lines).toBeNull();
  }, 20_000);
});
