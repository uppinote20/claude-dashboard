/**
 * Project info widget - displays directory name, git branch, and ahead/behind status
 * @handbook 3.3-widget-data-sources
 * @handbook 3.7-widget-module-cache
 * @handbook 3.8-git-last-known
 * @handbook 8.4-test-cache-reset
 * @tested scripts/__tests__/widgets.test.ts
 * @tested scripts/__tests__/git-widgets-slow.test.ts
 */

import { basename, relative } from 'path';
import type { Widget } from './base.js';
import type { WidgetContext, ProjectInfoData } from '../types.js';
import { colorize, getTheme } from '../utils/colors.js';
import { ICON } from '../utils/emoji.js';
import { osc8Link } from '../utils/formatters.js';
import { branchFromHead, execGit, lastKnown, readHead } from '../utils/git.js';

/**
 * TTL-based cache for git data (5 seconds).
 * Branch/remote rarely change; dirty status is the most volatile.
 */
const GIT_CACHE_TTL_MS = 5_000;

let gitCache: {
  cwd: string;
  data: { branch?: string; dirty: boolean; ab: { ahead: number; behind: number } | null; remoteUrl?: string };
  timestamp: number;
} | null = null;

/**
 * Get current git branch
 */
async function getGitBranch(cwd: string): Promise<string | undefined> {
  const branch = branchFromHead(await readHead(cwd));
  if (branch) return branch;

  // Only git can tell: a bare repository, reftable refs, or no repository at all
  try {
    const result = await execGit(['rev-parse', '--abbrev-ref', 'HEAD'], cwd, 500);
    return result.trim() || undefined;
  } catch {
    return undefined;
  }
}

/**
 * Check if git working directory has uncommitted changes
 */
async function isGitDirty(cwd: string): Promise<boolean> {
  const dirty = await lastKnown('dirty', cwd, async () => {
    const result = await execGit(['status', '--porcelain'], cwd, 1000);
    return result.trim().length > 0;
  });
  return dirty ?? false;
}

/**
 * Get ahead/behind counts relative to upstream
 * Returns { ahead, behind } or null if no upstream
 */
function getAheadBehind(cwd: string): Promise<{ ahead: number; behind: number } | null> {
  return lastKnown('ahead-behind', cwd, async () => {
    const result = await execGit(['rev-list', '--left-right', '--count', '@{u}...HEAD'], cwd, 500);
    const parts = result.trim().split(/\s+/);
    if (parts.length !== 2) return null;
    return {
      behind: parseInt(parts[0], 10) || 0,
      ahead: parseInt(parts[1], 10) || 0,
    };
  });
}

/**
 * Get git remote origin URL
 */
async function getGitRemoteUrl(cwd: string): Promise<string | undefined> {
  // Normalized inside: the raw URL may carry a token, which must not reach the cache file
  const url = await lastKnown('remote-url', cwd, async () => {
    const result = await execGit(['remote', 'get-url', 'origin'], cwd, 500);
    return normalizeGitUrl(result.trim());
  });
  return url ?? undefined;
}

/**
 * Normalize git remote URL to HTTPS web URL.
 * - git@github.com:user/repo.git   → https://github.com/user/repo
 * - ssh://git@github.com/user/repo → https://github.com/user/repo
 * - https://github.com/user/repo.git → https://github.com/user/repo
 */
function normalizeGitUrl(url: string): string | null {
  // SSH: git@host:path or ssh://git@host/path
  const sshMatch = url.match(/^(?:ssh:\/\/)?git@([^:/]+)[:/](.+?)(?:\.git)?$/);
  if (sshMatch) return `https://${sshMatch[1]}/${sshMatch[2]}`;

  // HTTPS: strip .git suffix and userinfo (user:token@)
  const httpsMatch = url.match(/^https?:\/\/(?:[^@/]+@)?(.+?)(?:\.git)?$/);
  if (httpsMatch) return `https://${httpsMatch[1]}`;

  return null;
}

/**
 * Get all git data with TTL cache to avoid spawning 4 subprocesses per render.
 */
async function getGitData(cwd: string) {
  if (gitCache && gitCache.cwd === cwd && Date.now() - gitCache.timestamp < GIT_CACHE_TTL_MS) {
    return gitCache.data;
  }

  const [branch, dirty, ab, remoteUrl] = await Promise.all([
    getGitBranch(cwd),
    isGitDirty(cwd),
    getAheadBehind(cwd),
    getGitRemoteUrl(cwd),
  ]);

  const data = { branch, dirty, ab, remoteUrl };
  gitCache = { cwd, data, timestamp: Date.now() };
  return data;
}

export const projectInfoWidget: Widget<ProjectInfoData> = {
  id: 'projectInfo',
  name: 'Project Info',

  async getData(ctx: WidgetContext): Promise<ProjectInfoData | null> {
    const currentDir = ctx.stdin.workspace?.current_dir;
    if (!currentDir) {
      return null;
    }

    const projectDir = ctx.stdin.workspace?.project_dir;

    // Use project_dir for display name when available
    const dirName = basename(projectDir || currentDir);

    // Compute relative subpath when CWD differs from project root
    const subPath = (projectDir && currentDir !== projectDir && currentDir.startsWith(projectDir + '/'))
      ? relative(projectDir, currentDir)
      : undefined;

    // A Claude Code worktree session, else any linked worktree made with `git worktree add`
    const worktreeName = ctx.stdin.worktree?.name || ctx.stdin.workspace.git_worktree || undefined;

    const { branch, dirty, ab, remoteUrl } = await getGitData(currentDir);

    let gitBranch: string | undefined;
    let ahead: number | undefined;
    let behind: number | undefined;

    if (branch) {
      gitBranch = dirty ? `${branch}*` : branch;

      if (ab) {
        ahead = ab.ahead;
        behind = ab.behind;
      }
    }

    return {
      dirName,
      gitBranch,
      ahead,
      behind,
      subPath,
      worktreeName,
      remoteUrl: remoteUrl && branch
        ? `${remoteUrl}/tree/${branch.split('/').map(encodeURIComponent).join('/')}`
        : undefined,
    };
  },

  render(data: ProjectInfoData, _ctx: WidgetContext): string {
    const theme = getTheme();
    const parts: string[] = [];

    // Directory name with folder icon, and subpath when CWD differs from project root
    const dirDisplay = data.subPath
      ? `${ICON.folder} ${data.dirName} (${data.subPath})`
      : `${ICON.folder} ${data.dirName}`;
    parts.push(colorize(dirDisplay, theme.folder));

    // Git branch in parentheses with ahead/behind indicators
    if (data.gitBranch) {
      let branchStr = data.gitBranch;

      const aheadStr = (data.ahead ?? 0) > 0 ? `↑${data.ahead}` : '';
      const behindStr = (data.behind ?? 0) > 0 ? `↓${data.behind}` : '';
      const indicators = `${aheadStr}${behindStr}`;

      if (indicators) {
        branchStr += ` ${indicators}`;
      }

      parts.push(colorize(`(${osc8Link(data.remoteUrl, branchStr)})`, theme.branch));
    }

    // Worktree indicator; git names a worktree after its directory, so don't print that name twice
    if (data.worktreeName) {
      const name = data.worktreeName === data.dirName ? '' : `:${data.worktreeName}`;
      parts.push(colorize(`${ICON.tree} wt${name}`, theme.info));
    }

    return parts.join(' ');
  },
};

export function clearGitCacheForTest(): void {
  gitCache = null;
}
