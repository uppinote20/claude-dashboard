/**
 * Git utilities - async git commands, the branch read straight from HEAD, and the last known
 * answers that stand in while git is too slow to give one
 * @handbook 3.3-widget-data-sources
 * @handbook 3.8-git-last-known
 * @tested scripts/__tests__/git.test.ts
 */

import { execFile } from 'child_process';
import { createReadStream } from 'fs';
import { readFile, realpath } from 'fs/promises';
import { dirname, join, resolve } from 'path';
import { STALE_CACHE_TTL_SECONDS, fileCachePath, loadFileCache, saveFileCache } from './file-cache.js';
import { hashToken } from './hash.js';

/** Git gave no answer: it ran out of time or could not start. An error it exits with is an answer. */
export class GitNoAnswer extends Error {}

/**
 * Run git command asynchronously with timeout. Rejects with GitNoAnswer when git gave none.
 */
export function execGit(args: string[], cwd: string, timeout: number, maxBuffer?: number): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile('git', ['--no-optional-locks', ...args], {
      cwd,
      encoding: 'utf-8',
      timeout,
      maxBuffer,
    }, (error, stdout) => {
      if (!error) resolve(stdout);
      // Only a git that exited by itself leaves an exit code
      else reject(typeof error.code === 'number' ? error : new GitNoAnswer(error.message));
    });
  });
}

const readText = (path: string) => readFile(path, 'utf-8').then((text) => text.trim(), () => null);

/**
 * The content of HEAD for the checkout `cwd` is in, read without starting git so that it is
 * there however busy the machine is. Null outside a checkout and in a bare repository.
 */
export async function readHead(cwd: string): Promise<string | null> {
  // Git would look there instead of walking up
  if (process.env.GIT_DIR) return null;
  // Like git, walk up the real path: the parents of a symlink may hold another repository
  let dir = await realpath(cwd).catch(() => null);
  while (dir) {
    const dotGit = join(dir, '.git');
    const head = await readText(join(dotGit, 'HEAD'));
    if (head !== null) return head;
    // Linked worktrees and submodules: `.git` is a file naming the real directory
    const target = (await readText(dotGit))?.match(/^gitdir: (.+)$/m)?.[1];
    if (target) return readText(resolve(dir, target, 'HEAD'));
    const parent = dirname(dir);
    dir = parent === dir ? null : parent;
  }
  return null;
}

const DETACHED_HEAD = /^[0-9a-f]{40,64}$/;
// The characters git allows in a branch name. The leading dot it forbids is what a reftable
// repository puts there (`refs/heads/.invalid`), whose real HEAD only git can read.
const BRANCH_HEAD = /^ref: refs\/heads\/(?!\.)([^\x00-\x20\x7f~^:?*[\\]+)$/;

/** The branch HEAD names, `HEAD` when detached (as `git rev-parse --abbrev-ref`), else undefined. */
export function branchFromHead(head: string | null): string | undefined {
  if (head === null) return undefined;
  return DETACHED_HEAD.test(head) ? 'HEAD' : head.match(BRANCH_HEAD)?.[1];
}

/** Write an answer down unless the same one was saved recently, so most renders write nothing. */
async function remember(file: string, answer: unknown): Promise<void> {
  const saved = await loadFileCache(file, STALE_CACHE_TTL_SECONDS / 2);
  if (saved && JSON.stringify(saved.data) === JSON.stringify(answer)) return;
  await saveFileCache(file, answer);
}

/**
 * Ask git through `ask`; when it gives no answer (GitNoAnswer), return its last answer to the
 * same question (`what`) from any earlier render, up to an hour old. Null when git answered with
 * an error, such as "no upstream", or never answered.
 *
 * Answers are kept per directory and HEAD, so one branch never shows another's. They are
 * stored on disk: return what the widget needs, not raw output that may hold credentials.
 */
export async function lastKnown<T>(what: string, cwd: string, ask: () => Promise<T>): Promise<T | null> {
  const head = await readHead(cwd);
  // Without a branch to tell answers apart, keep none
  const file = branchFromHead(head) && fileCachePath(`git-${hashToken([cwd, head, what].join('\0'))}.json`);

  let answer: T | null = null;
  try {
    answer = await ask();
  } catch (error) {
    if (error instanceof GitNoAnswer) {
      return file ? ((await loadFileCache<T | null>(file, STALE_CACHE_TTL_SECONDS))?.data ?? null) : null;
    }
  }
  if (file) await remember(file, answer);
  return answer;
}

/** Files read at once while counting untracked lines. */
const COUNT_CONCURRENCY = 16;

/** File list cap: a forgotten node_modules outgrows execFile's 1 MiB default. */
const LIST_MAX_BYTES = 64 * 1024 * 1024;

/** Git's own heuristic: a NUL byte in the first 8000 bytes means the file is binary. */
const BINARY_SNIFF_BYTES = 8000;

const NEWLINE = 0x0a;

/**
 * Newlines in one file, or 0 for a binary file, a directory (nested worktree) or an unreadable path.
 */
async function countTextLines(file: string, signal: AbortSignal): Promise<number> {
  let lines = 0;
  let sniffed = false;
  try {
    for await (const chunk of createReadStream(file, { signal }) as AsyncIterable<Buffer>) {
      if (!sniffed) {
        if (chunk.subarray(0, BINARY_SNIFF_BYTES).includes(0)) return 0;
        sniffed = true;
      }
      for (let at = chunk.indexOf(NEWLINE); at !== -1; at = chunk.indexOf(NEWLINE, at + 1)) lines++;
    }
    return lines;
  } catch {
    return 0;
  }
}

/**
 * Count total lines in untracked (new) text files. Binary files are skipped, as `git diff
 * --shortstat` does for tracked ones: their stray newline bytes are not lines.
 * When `timeout` runs out, the last complete count stands in, else what was counted so far.
 */
export async function countUntrackedLines(cwd: string, timeout: number): Promise<number> {
  const signal = AbortSignal.timeout(timeout);
  let total = 0;

  const count = async () => {
    const out = await execGit(['ls-files', '--others', '--exclude-standard', '-z'], cwd, timeout, LIST_MAX_BYTES);
    const files = out.split('\0').filter(Boolean);
    let next = 0;
    const worker = async () => {
      while (next < files.length && !signal.aborted) {
        const lines = await countTextLines(join(cwd, files[next++]), signal);
        total += lines;
      }
    };
    await Promise.all(Array.from({ length: COUNT_CONCURRENCY }, worker));
    if (signal.aborted) throw new GitNoAnswer('timed out');
    return total;
  };

  return (await lastKnown('untracked-lines', cwd, count)) ?? total;
}
