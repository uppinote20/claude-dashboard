/**
 * @handbook 8.1-test-structure
 * @covers scripts/utils/git.ts
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'fs';
import path from 'path';
import os from 'os';
import { GitNoAnswer, branchFromHead, countUntrackedLines, execGit, lastKnown, readHead } from '../utils/git.js';
import { FILE_CACHE_DIR } from '../utils/file-cache.js';
import { git, stubSlowGit } from './fixtures.js';

// Last known answers go to ~/.cache: keep them out of the real one
const HOME = vi.hoisted(() => `${process.env.TMPDIR ?? '/tmp'}/cd-git-home-${process.pid}`);
vi.mock('os', async (importOriginal) => {
  const os = await importOriginal<typeof import('os')>();
  return { ...os, homedir: () => HOME, default: { ...os, homedir: () => HOME } };
});

let repo: string;
const write = (name: string, content: string | Buffer) => writeFileSync(path.join(repo, name), content);

beforeEach(() => {
  // Real path: git reports it, and macOS keeps its temp dir behind a symlink
  repo = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'cd-git-')));
  git(repo, 'init', '-b', 'main');
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(repo, { recursive: true, force: true });
  rmSync(HOME, { recursive: true, force: true });
});

const slowGit = (seconds: number) => stubSlowGit(path.join(HOME, 'bin'), seconds);

describe('countUntrackedLines', () => {

  it('sums lines across untracked text files, whatever their names', async () => {
    write('a.txt', '1\n2\n3\n');
    write('한글 이름.md', '1\n2\n');
    expect(await countUntrackedLines(repo, 5000)).toBe(5);
  });

  it('skips binary files even when they contain newline bytes', async () => {
    write('a.txt', '1\n');
    write('clip.mp4', Buffer.concat([Buffer.from([0, 1, 2]), Buffer.from('\n'.repeat(500))]));
    expect(await countUntrackedLines(repo, 5000)).toBe(1);
  });

  it('counts past the first read chunk of a large text file', async () => {
    write('big.log', 'line\n'.repeat(50_000));
    expect(await countUntrackedLines(repo, 5000)).toBe(50_000);
  });

  it('skips ignored files and nested repositories', async () => {
    write('.gitignore', 'skip.txt\n');
    write('skip.txt', '1\n2\n');
    mkdirSync(path.join(repo, 'nested'));
    git(path.join(repo, 'nested'), 'init');
    writeFileSync(path.join(repo, 'nested', 'x.txt'), '1\n2\n');
    expect(await countUntrackedLines(repo, 5000)).toBe(1);
  });

  it('counts when the file list outgrows the default 1 MiB exec buffer', async () => {
    const pad = 'n'.repeat(230);
    for (let i = 0; i < 4_700; i++) write(`${pad}-${i}`, '1\n');
    expect(await countUntrackedLines(repo, 15_000)).toBe(4_700);
  }, 30_000);

  it('falls back to the last complete count when git is too slow', async () => {
    write('a.txt', '1\n2\n');
    expect(await countUntrackedLines(repo, 5000)).toBe(2);
    slowGit(1);
    expect(await countUntrackedLines(repo, 100)).toBe(2);
  });

  it('falls back to it when time runs out while reading the files', async () => {
    write('a.txt', '1\n2\n');
    expect(await countUntrackedLines(repo, 5000)).toBe(2);
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort());
    expect(await countUntrackedLines(repo, 5000)).toBe(2);
    timeout.mockRestore();
  });

  it('returns 0 outside a repository', async () => {
    expect(await countUntrackedLines(path.join(repo, 'missing'), 5000)).toBe(0);
  });
});

describe('readHead and branchFromHead', () => {
  const branch = async (cwd: string) => branchFromHead(await readHead(cwd));

  it('agrees with git on a branch, in a subdirectory, a worktree and when detached', async () => {
    git(repo, 'commit', '--allow-empty', '-m', 'x');
    const sub = path.join(repo, 'a', 'b');
    mkdirSync(sub, { recursive: true });
    const worktree = path.join(repo, 'wt');
    git(repo, 'worktree', 'add', worktree, '-b', 'feat/한글-x');

    for (const cwd of [repo, sub, worktree]) {
      expect(await branch(cwd), cwd).toBe(git(cwd, 'rev-parse', '--abbrev-ref', 'HEAD'));
    }
    expect(await branch(worktree)).toBe('feat/한글-x');

    git(repo, 'checkout', '--detach');
    expect(await branch(sub)).toBe('HEAD');
  });

  it('names the branch of a repository without commits', async () => {
    expect(await branch(repo)).toBe('main');
  });

  it('follows a symlinked directory to its own repository, not the link\'s parent', async () => {
    const other = path.join(repo, 'other');
    mkdirSync(path.join(other, 'sub'), { recursive: true });
    git(other, 'init', '-b', 'elsewhere');
    symlinkSync(path.join(other, 'sub'), path.join(repo, 'link'));
    expect(await branch(path.join(repo, 'link'))).toBe('elsewhere');
  });

  it('leaves what only git can tell to git', async () => {
    expect(await readHead(path.join(repo, 'missing'))).toBeNull();
    // A reftable repository keeps this placeholder in HEAD
    expect(branchFromHead('ref: refs/heads/.invalid')).toBeUndefined();
    expect(branchFromHead('ref: refs/remotes/origin/main')).toBeUndefined();
    vi.stubEnv('GIT_DIR', '/elsewhere/.git');
    expect(await readHead(repo)).toBeNull();
  });

  it('rejects a HEAD that git would not have written', () => {
    expect(branchFromHead('ref: refs/heads/a\x1b]8;;x')).toBeUndefined();
    expect(branchFromHead('')).toBeUndefined();
  });
});

describe('execGit', () => {
  it('tells an error git exits with from no answer at all', async () => {
    await expect(execGit(['rev-parse', '@{u}'], repo, 5000)).rejects.not.toBeInstanceOf(GitNoAnswer);
    await expect(execGit(['version'], path.join(repo, 'missing'), 5000)).rejects.toBeInstanceOf(GitNoAnswer);
    slowGit(1);
    await expect(execGit(['version'], repo, 50)).rejects.toBeInstanceOf(GitNoAnswer);
  });
});

describe('lastKnown', () => {
  const slow = () => execGit(['version'], repo, 50);
  const noUpstream = () => execGit(['rev-parse', '@{u}'], repo, 5000);
  const store = () => (existsSync(FILE_CACHE_DIR) ? readdirSync(FILE_CACHE_DIR).filter((f) => f.startsWith('git-')) : []);

  it('returns the last answer to the same question when git times out', async () => {
    await lastKnown('q', repo, async () => ({ ahead: 2 }));
    slowGit(1);
    expect(await lastKnown('q', repo, slow)).toEqual({ ahead: 2 });
    expect(await lastKnown('another', repo, slow)).toBeNull();
  });

  it('never carries an answer over to another branch', async () => {
    await lastKnown('q', repo, async () => 'on main');
    git(repo, 'checkout', '-b', 'other');
    slowGit(1);
    expect(await lastKnown('q', repo, slow)).toBeNull();
  });

  it('takes an error from git as an answer that replaces the last one', async () => {
    await lastKnown('q', repo, async () => 'old');
    expect(await lastKnown('q', repo, noUpstream)).toBeNull();
    slowGit(1);
    expect(await lastKnown('q', repo, slow)).toBeNull();
  });

  it('forgets answers older than an hour', async () => {
    await lastKnown('q', repo, async () => 'old');
    const file = path.join(FILE_CACHE_DIR, store()[0]);
    writeFileSync(file, JSON.stringify({ data: 'old', timestamp: Date.now() - 3_601_000 }));
    slowGit(1);
    expect(await lastKnown('q', repo, slow)).toBeNull();
  });

  it('writes an unchanged answer only once', async () => {
    await lastKnown('q', repo, async () => 'same');
    const file = path.join(FILE_CACHE_DIR, store()[0]);
    const first = readFileSync(file, 'utf8');
    await new Promise((r) => setTimeout(r, 5));
    await lastKnown('q', repo, async () => 'same');
    expect(readFileSync(file, 'utf8')).toBe(first);
    await lastKnown('q', repo, async () => 'changed');
    expect(readFileSync(file, 'utf8')).toContain('changed');
  });

  it('keeps nothing when HEAD cannot tell branches apart', async () => {
    writeFileSync(path.join(repo, '.git', 'HEAD'), 'ref: refs/heads/.invalid\n');
    expect(await lastKnown('q', repo, async () => 'x')).toBe('x');
    expect(store()).toEqual([]);
  });
});
