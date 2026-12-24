/**
 * @handbook 8.1-test-structure
 * @covers scripts/widgets/prompt-cache.ts
 */
import { describe, it, expect } from 'vitest';
import type { PromptCacheStdin, Translations, WidgetContext } from '../types.js';
import { PRESET_CHAR_MAP } from '../types.js';
import { getWidget } from '../widgets/index.js';
import { promptCacheDetailWidget } from '../widgets/prompt-cache.js';
import { ICON } from '../utils/emoji.js';
import { getTranslationsByLang } from '../utils/i18n.js';
import { MOCK_CONFIG, MOCK_STDIN, MOCK_TRANSLATIONS, stripAnsi } from './fixtures.js';

const WARM: PromptCacheStdin = {
  warm: true,
  caching_observed: true,
  misses: 2,
  miss_recache_tokens: 45_200,
  last_miss_cause: { causes: ['tools_changed'] },
  recache_tokens_if_cold: 120_000,
};

/** The widget's text without color codes, or null when it hides. */
async function show(cache?: Partial<PromptCacheStdin>, translations: Translations = MOCK_TRANSLATIONS) {
  const ctx: WidgetContext = {
    stdin: { ...MOCK_STDIN, prompt_cache: cache && { ...WARM, ...cache } },
    config: MOCK_CONFIG,
    translations,
    rateLimits: null,
  };
  const data = await promptCacheDetailWidget.getData(ctx);
  return data && stripAnsi(promptCacheDetailWidget.render(data, ctx));
}

describe('promptCacheDetailWidget', () => {
  it('is registered under the `d` preset char', () => {
    expect(PRESET_CHAR_MAP.d).toBe('promptCacheDetail');
    expect(getWidget('promptCacheDetail')).toBe(promptCacheDetailWidget);
  });

  it('shows what misses cost, with the last cause', async () => {
    expect(await show({})).toBe('miss 45K (tools changed)');
  });

  it('adds what the next request costs only while the cache is cold', async () => {
    expect(await show({ warm: false })).toBe(`${ICON.snowflake} 120K to re-cache · miss 45K (tools changed)`);
    expect(await show({ warm: false, misses: 0, miss_recache_tokens: 0, last_miss_cause: null })).toBe(
      `${ICON.snowflake} 120K to re-cache`
    );
  });

  it('leaves the cause out when Claude Code found none', async () => {
    expect(await show({ last_miss_cause: null })).toBe('miss 45K');
    expect(await show({ last_miss_cause: undefined })).toBe('miss 45K');
    expect(await show({ last_miss_cause: { causes: [] } })).toBe('miss 45K');
  });

  it('spells out a cause it has no label for', async () => {
    expect(await show({ last_miss_cause: { causes: ['ttl_expired_5m', 'some_new_cause'] } })).toBe(
      'miss 45K (5m expired, some new cause)'
    );
  });

  it('hides without a token count to show', async () => {
    expect(await show()).toBeNull();
    expect(await show({ caching_observed: false })).toBeNull();
    expect(await show({ miss_recache_tokens: 0 })).toBeNull();
    // Right after a compaction the cold size is unknown; older versions send neither field.
    expect(await show({ warm: false, recache_tokens_if_cold: null, miss_recache_tokens: undefined })).toBeNull();
  });

  it('has the same cause labels in every locale', async () => {
    const [en, ko] = [getTranslationsByLang('en'), getTranslationsByLang('ko')];
    expect(Object.keys(ko.widgets.cacheCauses)).toEqual(Object.keys(en.widgets.cacheCauses));
    expect(await show({ warm: false }, ko)).toBe(`${ICON.snowflake} 120K 재캐시 예정 · miss 45K (도구 변경)`);
  });
});
