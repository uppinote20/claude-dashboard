/**
 * Account widget - names the Claude account rendering the status line.
 * Follows CLAUDE_CONFIG_DIR via getClaudeJsonPath(), so two accounts run
 * side by side show different names.
 * @handbook 3.3-widget-data-sources
 * @handbook 4.7-cross-process-file-cache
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
import { fileCachePath, loadFileCache, saveFileCache } from '../utils/file-cache.js';
import { hashToken } from '../utils/hash.js';

const MAX_LABEL_LENGTH = 20;

/**
 * Age limit for the email file cache. Freshness comes from the mtime check,
 * not from this TTL; it only has to match the hourly cleanup sweep, which
 * deletes `account-*` files older than an hour anyway (a longer TTL would be
 * dead config). Cost: one ~4ms re-parse of .claude.json per hour.
 */
const ACCOUNT_CACHE_TTL_SECONDS = 3600;

/**
 * .claude.json is hundreds of KB and rewritten by Claude Code itself, so a
 * TTL would either re-parse it needlessly or serve a stale account. Keying on
 * path + mtime costs one stat per render and re-reads only after a write
 * (e.g. /login to another account). The status line runs as a fresh process
 * per render, so the extracted email is also kept in a small file cache —
 * the in-memory slot only helps long-lived hosts (the mod pane).
 */
interface EmailCacheEntry { path: string; mtimeMs: number; email: string | null }
let emailCache: EmailCacheEntry | null = null;

const isFresh = (entry: EmailCacheEntry | null | undefined, path: string, mtimeMs: number) =>
  entry?.path === path && entry.mtimeMs === mtimeMs;

async function readAccountEmail(): Promise<string | null> {
  const path = getClaudeJsonPath();
  let mtimeMs: number;
  try {
    mtimeMs = (await stat(path)).mtimeMs;
  } catch {
    return null; // Not logged in through Claude Code (API key, gateway)
  }
  if (isFresh(emailCache, path, mtimeMs)) return emailCache!.email;

  const cacheFile = fileCachePath(`account-${hashToken(path)}.json`);
  const cached = (await loadFileCache<EmailCacheEntry>(cacheFile, ACCOUNT_CACHE_TTL_SECONDS))?.data;
  if (isFresh(cached, path, mtimeMs)) {
    emailCache = cached!;
    return cached!.email;
  }

  let email: string | null = null;
  try {
    const value = JSON.parse(await readFile(path, 'utf-8'))?.oauthAccount?.emailAddress;
    email = (typeof value === 'string' && value.trim()) || null;
  } catch (error) {
    // Claude Code may be mid-write; the next render retries on the new mtime
    debugLog('account', `failed to read ${path}`, error);
  }
  emailCache = { path, mtimeMs, email };
  await saveFileCache(cacheFile, emailCache);
  return email;
}

/**
 * Pick the display label: a configured alias wins, else the email's local part.
 * Alias keys match case-insensitively — emails are case-insensitive in practice
 * and users type them by hand. The local-part fallback keeps the case stored
 * in .claude.json (`Bob@Corp.com` → `Bob`).
 */
function resolveAccountLabel(
  email: string,
  labels: Record<string, string> | undefined,
): string {
  const wanted = email.toLowerCase();
  for (const [key, label] of Object.entries(labels ?? {})) {
    // labels come from hand-edited JSON, so the value type is not guaranteed
    const alias = typeof label === 'string' ? label.trim() : '';
    if (alias && key.trim().toLowerCase() === wanted) return alias;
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
