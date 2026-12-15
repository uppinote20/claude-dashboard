/**
 * Account widget - names the Claude account rendering the status line.
 * Follows CLAUDE_CONFIG_DIR via getClaudeJsonPath(), so two accounts run
 * side by side show different names.
 * @handbook 3.3-widget-data-sources
 * @handbook 3.7-widget-module-cache
 * @tested scripts/__tests__/account.test.ts
 */

import { readFile, stat } from 'fs/promises';
import type { Widget } from './base.js';
import type { WidgetContext, AccountData } from '../types.js';
import { colorize, getTheme } from '../utils/colors.js';
import { ICON } from '../utils/emoji.js';
import { getClaudeJsonPath } from '../utils/config-dir.js';
import { truncate } from '../utils/formatters.js';
import { debugLog } from '../utils/debug.js';

const MAX_LABEL_LENGTH = 20;

/**
 * .claude.json is hundreds of KB and rewritten by Claude Code itself, so a
 * TTL would either re-parse it needlessly or serve a stale account. Keying on
 * path + mtime costs one stat per render and re-reads only after a write
 * (e.g. /login to another account).
 */
let emailCache: { path: string; mtimeMs: number; email: string | null } | null = null;

async function readAccountEmail(): Promise<string | null> {
  const path = getClaudeJsonPath();
  let mtimeMs: number;
  try {
    mtimeMs = (await stat(path)).mtimeMs;
  } catch {
    return null; // Not logged in through Claude Code (API key, gateway)
  }
  if (emailCache?.path === path && emailCache.mtimeMs === mtimeMs) {
    return emailCache.email;
  }

  let email: string | null = null;
  try {
    const parsed = JSON.parse(await readFile(path, 'utf-8'));
    const value = parsed?.oauthAccount?.emailAddress;
    email = typeof value === 'string' && value.trim() ? value.trim() : null;
  } catch (error) {
    // Claude Code may be mid-write; the next render retries on the new mtime
    debugLog('account', `failed to read ${path}`, error);
  }
  emailCache = { path, mtimeMs, email };
  return email;
}

/**
 * Pick the display label: a configured alias wins, else the email's local part.
 * Alias keys match case-insensitively — emails are case-insensitive in practice
 * and users type them by hand.
 */
export function resolveAccountLabel(
  email: string,
  labels: Record<string, string> | undefined,
): string {
  const wanted = email.toLowerCase();
  for (const [key, label] of Object.entries(labels ?? {})) {
    if (key.trim().toLowerCase() === wanted && typeof label === 'string' && label.trim()) {
      return label.trim();
    }
  }
  return email.split('@')[0] || email;
}

export const accountWidget: Widget<AccountData> = {
  id: 'account',
  name: 'Account',

  async getData(ctx: WidgetContext): Promise<AccountData | null> {
    const email = await readAccountEmail();
    if (!email) return null;
    return { label: resolveAccountLabel(email, ctx.config.accountLabels) };
  },

  render(data: AccountData): string {
    return `${ICON.idCard} ${colorize(truncate(data.label, MAX_LABEL_LENGTH), getTheme().secondary)}`;
  },
};
