/**
 * Provider detection utility
 * Detects whether Claude is running via Anthropic, z.ai, or ZHIPU
 * @handbook 7.2-provider-detection
 * @tested scripts/__tests__/provider.test.ts
 */

import type { StdinInput } from '../types.js';

/**
 * Provider type for API routing
 */
export type ProviderType = 'anthropic' | 'zai' | 'zhipu';

/**
 * Detect current provider based on ANTHROPIC_BASE_URL
 */
export function detectProvider(): ProviderType {
  const baseUrl = process.env.ANTHROPIC_BASE_URL || '';

  if (baseUrl.includes('api.z.ai')) {
    return 'zai';
  }
  if (baseUrl.includes('bigmodel.cn')) {
    return 'zhipu';
  }

  return 'anthropic';
}

/**
 * Check if using z.ai or ZHIPU provider
 */
export function isZaiProvider(): boolean {
  const provider = detectProvider();
  return provider === 'zai' || provider === 'zhipu';
}

/** Auth that bills per request, so the session has no 5h/7d subscription window. */
export const PER_REQUEST_AUTH_ENV = [
  'CLAUDE_CODE_USE_BEDROCK',
  'CLAUDE_CODE_USE_VERTEX',
  'CLAUDE_CODE_USE_FOUNDRY',
  'ANTHROPIC_API_KEY',
  'ANTHROPIC_AUTH_TOKEN',
] as const;

const isSet = (value: string | undefined) => value !== undefined && value !== '' && value !== '0' && value !== 'false';

/**
 * Whether missing 5h/7d windows are expected rather than a failed fetch: a gateway that reports
 * a spend limit instead, or per-request billing. A window on stdin always wins, since a
 * subscription can be in use with one of these variables set.
 */
export function hasNoSubscriptionQuota(stdin: StdinInput): boolean {
  const limits = stdin.rate_limits;
  if (limits?.five_hour || limits?.seven_day) return false;
  return Boolean(limits?.spend_limit) || PER_REQUEST_AUTH_ENV.some((name) => isSet(process.env[name]));
}

/**
 * Check if the 5h/7d limits do not apply to this session: z.ai uses a different quota system,
 * and API key, cloud provider and gateway sessions have no subscription window
 */
export function shouldHideAnthropicLimits(stdin: StdinInput): boolean {
  return isZaiProvider() || hasNoSubscriptionQuota(stdin);
}

/**
 * Get the z.ai API base URL from ANTHROPIC_BASE_URL
 * Extracts the origin (scheme + host) for quota API calls
 */
export function getZaiApiBaseUrl(): string | null {
  const baseUrl = process.env.ANTHROPIC_BASE_URL;
  if (!baseUrl) {
    return null;
  }

  try {
    const url = new URL(baseUrl);
    return url.origin;
  } catch {
    return null;
  }
}
