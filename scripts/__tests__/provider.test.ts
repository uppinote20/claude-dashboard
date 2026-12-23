/**
 * @handbook 8.1-test-structure
 * @covers scripts/utils/provider.ts
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { hasNoSubscriptionQuota } from '../utils/provider.js';
import type { StdinInput } from '../types.js';
import { MOCK_STDIN } from './fixtures.js';

describe('provider', () => {
  const originalEnv = process.env.ANTHROPIC_BASE_URL;

  beforeEach(() => {
    delete process.env.ANTHROPIC_BASE_URL;
  });

  afterEach(() => {
    if (originalEnv !== undefined) {
      process.env.ANTHROPIC_BASE_URL = originalEnv;
    } else {
      delete process.env.ANTHROPIC_BASE_URL;
    }
  });

  describe('detectProvider', () => {
    it('should return anthropic by default', async () => {
      const { detectProvider } = await import('../utils/provider.js');
      expect(detectProvider()).toBe('anthropic');
    });

    it('should detect z.ai provider', async () => {
      process.env.ANTHROPIC_BASE_URL = 'https://api.z.ai/v1';
      const { detectProvider } = await import('../utils/provider.js');
      expect(detectProvider()).toBe('zai');
    });

    it('should detect ZHIPU provider', async () => {
      process.env.ANTHROPIC_BASE_URL = 'https://open.bigmodel.cn/api/paas/v4';
      const { detectProvider } = await import('../utils/provider.js');
      expect(detectProvider()).toBe('zhipu');
    });
  });

  describe('isZaiProvider', () => {
    it('should return false for anthropic', async () => {
      const { isZaiProvider } = await import('../utils/provider.js');
      expect(isZaiProvider()).toBe(false);
    });

    it('should return true for z.ai', async () => {
      process.env.ANTHROPIC_BASE_URL = 'https://api.z.ai/v1';
      const { isZaiProvider } = await import('../utils/provider.js');
      expect(isZaiProvider()).toBe(true);
    });

    it('should return true for ZHIPU', async () => {
      process.env.ANTHROPIC_BASE_URL = 'https://open.bigmodel.cn/api/paas/v4';
      const { isZaiProvider } = await import('../utils/provider.js');
      expect(isZaiProvider()).toBe(true);
    });
  });

  describe('getZaiApiBaseUrl', () => {
    it('should return null when no base URL', async () => {
      const { getZaiApiBaseUrl } = await import('../utils/provider.js');
      expect(getZaiApiBaseUrl()).toBeNull();
    });

    it('should extract origin from base URL', async () => {
      process.env.ANTHROPIC_BASE_URL = 'https://api.z.ai/v1/messages';
      const { getZaiApiBaseUrl } = await import('../utils/provider.js');
      expect(getZaiApiBaseUrl()).toBe('https://api.z.ai');
    });

    it('should return null for invalid URL', async () => {
      process.env.ANTHROPIC_BASE_URL = 'not-a-url';
      const { getZaiApiBaseUrl } = await import('../utils/provider.js');
      expect(getZaiApiBaseUrl()).toBeNull();
    });
  });

  describe('hasNoSubscriptionQuota', () => {
    const stdin = (rate_limits?: StdinInput['rate_limits']) => ({ ...MOCK_STDIN, rate_limits });
    const window = { used_percentage: 10, resets_at: 1 };
    const AUTH_ENV = [
      'CLAUDE_CODE_USE_BEDROCK', 'CLAUDE_CODE_USE_VERTEX', 'CLAUDE_CODE_USE_FOUNDRY',
      'ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN',
    ];

    // Keep a contributor's own auth out of these tests
    beforeEach(() => AUTH_ENV.forEach((name) => vi.stubEnv(name, '')));
    afterEach(() => vi.unstubAllEnvs());

    it('is false for a subscription session before its first response', () => {
      expect(hasNoSubscriptionQuota(stdin())).toBe(false);
    });

    it('is true behind a gateway that reports only a spend limit', () => {
      expect(hasNoSubscriptionQuota(stdin({ spend_limit: window }))).toBe(true);
    });

    it.each(AUTH_ENV)('is true with %s set', (name) => {
      vi.stubEnv(name, '1');
      expect(hasNoSubscriptionQuota(stdin())).toBe(true);
    });

    it('treats 0 and false as unset', () => {
      vi.stubEnv('CLAUDE_CODE_USE_BEDROCK', '0');
      vi.stubEnv('CLAUDE_CODE_USE_VERTEX', 'false');
      expect(hasNoSubscriptionQuota(stdin())).toBe(false);
    });

    it('is false when stdin reports a subscription window, whatever the env says', () => {
      vi.stubEnv('ANTHROPIC_API_KEY', 'test');
      expect(hasNoSubscriptionQuota(stdin({ seven_day: window }))).toBe(false);
    });
  });
});
