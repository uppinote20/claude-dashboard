/**
 * @handbook 8.1-test-structure
 * @covers scripts/utils/git.ts
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execFileSync } from 'child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import path from 'path';
import os from 'os';
import { countUntrackedLines } from '../utils/git.js';

let repo: string;
const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, stdio: 'ignore' });
const write = (name: string, content: string | Buffer) => writeFileSync(path.join(repo, name), content);

describe('countUntrackedLines', () => {
  beforeEach(() => {
    repo = mkdtempSync(path.join(os.tmpdir(), 'cd-git-'));
    git(repo, 'init');
  });
  afterEach(() => rmSync(repo, { recursive: true, force: true }));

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

  it('returns 0 outside a repository', async () => {
    expect(await countUntrackedLines(path.join(repo, 'missing'), 5000)).toBe(0);
  });
});
