/**
 * Background view: run_in_background jobs and async agents, running first.
 * @handbook 9.5-pane-views
 * @tested scripts/__tests__/pane-views.test.ts
 */

import { colorize } from '../utils/colors.js';
import { ICON } from '../utils/emoji.js';
import { formatElapsed, truncate } from '../utils/formatters.js';
import { dim, emptyView, header, runningMarker, type ViewContext } from './shared.js';

const DESCRIPTION_CHARS = 40;
const SUMMARY_CHARS = 48;

/** `stale`: ids of the tasks that stopped without a notification (see staleTaskIds). */
export function renderBackground(v: ViewContext, stale: ReadonlySet<string>): string[] {
  const { t, theme, now } = v;
  const tasks = [...v.transcript.backgroundTasks].map(([id, task]) => ({ ...task, stale: stale.has(id) }));
  if (tasks.length === 0) return emptyView(v, ICON.hourglass, t.background, t.emptyBackground);

  tasks.sort((a, b) => Number(b.status === 'running') - Number(a.status === 'running') || b.startedAt - a.startedAt);
  const running = tasks.filter((x) => x.status === 'running' && !x.stale).length;
  const lines = [header(v, ICON.hourglass, t.background, `${running} ${t.running}`, String(tasks.length))];

  for (const task of tasks) {
    const description = task.description ? `"${truncate(task.description, DESCRIPTION_CHARS)}"` : '';
    const elapsed = formatElapsed((task.endedAt ?? now) - task.startedAt);
    if (task.status === 'running') {
      const shown = task.stale ? '' : `  ${colorize(elapsed, theme.secondary)}`;
      lines.push(`${runningMarker(v, task.stale)} ${colorize(task.kind, theme.model)}  ${description}${shown}`);
      continue;
    }
    const summary = task.summary ? `  ${truncate(task.summary, SUMMARY_CHARS)}` : '';
    if (task.status === 'completed') {
      lines.push(dim(v, `✓ ${task.kind}  ${description}  ${elapsed}${summary}`));
    } else {
      lines.push(`${colorize(`✗ ${task.status}`, theme.danger)} ${task.kind}  ${description}  ${colorize(elapsed + summary, theme.secondary)}`);
    }
  }
  return lines;
}
