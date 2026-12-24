/**
 * Pull request widget - the open PR (GitLab: MR) of the current branch and its review state
 *
 *   PR #1234 ✓    approved (GitLab: mergeable)
 *   PR #1234 ✗    changes requested
 *   PR #1234 ○    review pending
 *   MR !56 draft  draft
 *
 * Claude Code looks the PR up itself and drops the field once it merges or closes, so this
 * makes no request. Colors follow its footer badge; the symbols keep the states apart without
 * color. The mod API carries no PR, so the pane and band never show it.
 * @handbook 3.3-widget-data-sources
 * @tested scripts/__tests__/pull-request.test.ts
 */

import type { Widget } from './base.js';
import type { WidgetContext, PullRequestData, Translations } from '../types.js';
import { colorize, getTheme, type ThemeColors } from '../utils/colors.js';
import { osc8Link } from '../utils/formatters.js';

/** By `pr.review_state`. An absent or unknown state shows the number alone. */
const STATES = new Map<string | undefined, { color: keyof ThemeColors; mark: (t: Translations) => string }>([
  ['approved', { color: 'safe', mark: () => '✓' }],
  ['changes_requested', { color: 'danger', mark: () => '✗' }],
  ['pending', { color: 'warning', mark: () => '○' }],
  ['draft', { color: 'secondary', mark: (t) => t.widgets.draft }],
]);

export const pullRequestWidget: Widget<PullRequestData> = {
  id: 'pullRequest',
  name: 'Pull Request',

  async getData(ctx: WidgetContext): Promise<PullRequestData | null> {
    const { pr } = ctx.stdin;
    if (!pr || !Number.isInteger(pr.number)) return null;
    return {
      label: pr.kind === 'mr' ? `MR !${pr.number}` : `PR #${pr.number}`,
      url: pr.url,
      reviewState: pr.review_state,
    };
  },

  render(data: PullRequestData, ctx: WidgetContext): string {
    const theme = getTheme();
    const link = osc8Link(data.url, data.label);
    const state = STATES.get(data.reviewState);
    if (!state) return colorize(link, theme.info);
    return colorize(`${link} ${state.mark(ctx.translations)}`, theme[state.color]);
  },
};
