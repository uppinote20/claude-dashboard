/**
 * @handbook 8.1-test-structure
 * @covers scripts/widgets/pull-request.ts
 */
import { describe, it, expect } from 'vitest';
import { pullRequestWidget } from '../widgets/pull-request.js';
import { getTheme } from '../utils/colors.js';
import type { StdinInput, WidgetContext } from '../types.js';
import { MOCK_CONFIG, MOCK_STDIN, MOCK_TRANSLATIONS } from './fixtures.js';

const URL_1234 = 'https://github.com/acme/app/pull/1234';

async function render(pr: StdinInput['pr']): Promise<string | null> {
  const ctx: WidgetContext = { stdin: { ...MOCK_STDIN, pr }, config: MOCK_CONFIG, translations: MOCK_TRANSLATIONS };
  const data = await pullRequestWidget.getData(ctx);
  return data && pullRequestWidget.render(data, ctx);
}

const strip = (s: string | null) => s!.replace(/\x1b\[[0-9;]*m|\x1b\]8;;[^\x1b]*\x1b\\/g, '');

describe('pullRequestWidget', () => {
  it.each([
    ['approved', 'PR #1234 ✓', 'safe'],
    ['changes_requested', 'PR #1234 ✗', 'danger'],
    ['pending', 'PR #1234 ○', 'warning'],
    ['draft', 'PR #1234 draft', 'secondary'],
  ] as const)('shows %s with its own mark and color', async (review_state, text, color) => {
    const out = await render({ number: 1234, url: URL_1234, review_state });
    expect(strip(out)).toBe(text);
    expect(out!.startsWith(getTheme()[color])).toBe(true);
  });

  it('labels a GitLab merge request the GitLab way', async () => {
    const url = 'https://gitlab.com/acme/app/-/merge_requests/56';
    expect(strip(await render({ number: 56, url, review_state: 'approved', kind: 'mr' }))).toBe('MR !56 ✓');
  });

  it('shows the number alone when the state is absent or unknown', async () => {
    expect(strip(await render({ number: 1234, url: URL_1234 }))).toBe('PR #1234');
    expect(strip(await render({ number: 1234, url: URL_1234, review_state: 'queued' }))).toBe('PR #1234');
    expect(strip(await render({ number: 1234, url: URL_1234, review_state: 'toString' }))).toBe('PR #1234');
  });

  it('links the number to the pull request', async () => {
    expect(await render({ number: 1234, url: URL_1234 })).toContain(`\x1b]8;;${URL_1234}\x1b\\PR #1234\x1b]8;;\x1b\\`);
  });

  it('keeps the number when there is no usable link', async () => {
    expect(strip(await render({ number: 1234, review_state: 'approved' }))).toBe('PR #1234 ✓');
  });

  it('hides without an open pull request', async () => {
    expect(await render(undefined)).toBeNull();
    expect(await render({ number: undefined as unknown as number, url: URL_1234 })).toBeNull();
  });
});
