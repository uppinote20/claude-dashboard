/**
 * Lines Changed widget - displays uncommitted lines added/removed via git diff
 * Includes untracked (new) text files in the added count; binary files have no lines
 * @handbook 3.3-widget-data-sources
 * @handbook 3.7-widget-module-cache
 * @handbook 3.8-git-last-known
 * @handbook 8.4-test-cache-reset
 * @tested scripts/__tests__/widgets.test.ts
 * @tested scripts/__tests__/git-widgets-slow.test.ts
 */

import type { Widget } from './base.js';
import type { WidgetContext, LinesChangedData } from '../types.js';
import { colorize, getTheme } from '../utils/colors.js';
import { execGit, countUntrackedLines, lastKnown } from '../utils/git.js';

/**
 * Cache TTL for git diff stats (10 seconds)
 * File changes are infrequent during AI output
 */
const DIFF_CACHE_TTL_MS = 10_000;

let diffCache: {
  cwd: string;
  data: LinesChangedData | null;
  timestamp: number;
} | null = null;

export const linesChangedWidget: Widget<LinesChangedData> = {
  id: 'linesChanged',
  name: 'Lines Changed',

  async getData(ctx: WidgetContext): Promise<LinesChangedData | null> {
    const cwd = ctx.stdin.workspace?.current_dir;
    if (!cwd) return null;

    // Check TTL-based cache
    if (
      diffCache?.cwd === cwd &&
      Date.now() - diffCache.timestamp < DIFF_CACHE_TTL_MS
    ) {
      return diffCache.data;
    }

    const [diff, untracked] = await Promise.all([
      lastKnown('diff', cwd, async () => {
        const output = await execGit(['diff', 'HEAD', '--shortstat'], cwd, 1000);
        return {
          added: parseInt(output.match(/(\d+) insertion/)?.[1] ?? '0', 10),
          removed: parseInt(output.match(/(\d+) deletion/)?.[1] ?? '0', 10),
        };
      }),
      countUntrackedLines(cwd, 1000),
    ]);

    let data: LinesChangedData | null = null;
    // Without a diff, also discard untracked lines (e.g., empty repo with no HEAD)
    if (diff && (diff.added + untracked > 0 || diff.removed > 0)) {
      data = { added: diff.added + untracked, removed: diff.removed, untracked };
    }
    diffCache = { cwd, data, timestamp: Date.now() };
    return data;
  },

  render(data: LinesChangedData, _ctx: WidgetContext): string {
    const theme = getTheme();
    const parts: string[] = [];
    if (data.added > 0) parts.push(colorize(`+${data.added}`, theme.safe));
    if (data.removed > 0) parts.push(colorize(`-${data.removed}`, theme.danger));
    return parts.join(' ');
  },
};

export function clearDiffCacheForTest(): void {
  diffCache = null;
}
