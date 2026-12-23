/**
 * Git utilities - shared async git command execution
 * @handbook 3.3-widget-data-sources
 * @tested scripts/__tests__/git.test.ts
 */

import { execFile } from 'child_process';
import { createReadStream } from 'fs';
import { join } from 'path';

/**
 * Run git command asynchronously with timeout
 */
export function execGit(args: string[], cwd: string, timeout: number, maxBuffer?: number): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile('git', ['--no-optional-locks', ...args], {
      cwd,
      encoding: 'utf-8',
      timeout,
      maxBuffer,
    }, (error, stdout) => {
      if (error) reject(error);
      else resolve(stdout);
    });
  });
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
 * Files not read within `timeout` are left out of the count.
 */
export async function countUntrackedLines(cwd: string, timeout: number): Promise<number> {
  const signal = AbortSignal.timeout(timeout);
  let files: string[];
  try {
    const out = await execGit(['ls-files', '--others', '--exclude-standard', '-z'], cwd, timeout, LIST_MAX_BYTES);
    files = out.split('\0').filter(Boolean);
  } catch {
    return 0;
  }

  let total = 0;
  let next = 0;
  const worker = async () => {
    while (next < files.length && !signal.aborted) {
      const lines = await countTextLines(join(cwd, files[next++]), signal);
      total += lines;
    }
  };
  await Promise.all(Array.from({ length: COUNT_CONCURRENCY }, worker));
  return total;
}
