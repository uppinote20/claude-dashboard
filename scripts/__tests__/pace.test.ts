/**
 * @handbook 8.1-test-structure
 * @covers scripts/widgets/pace.ts
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { paceWidget } from '../widgets/pace.js';
import type { UsageLimits, WidgetContext } from '../types.js';
import { MOCK_CONFIG, MOCK_STDIN, MOCK_TRANSLATIONS, NOW, limitAt, stubSubscriptionEnv } from './fixtures.js';

const strip = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '');

const ctx = (limits: Partial<UsageLimits> | null): WidgetContext => ({
  stdin: MOCK_STDIN,
  config: MOCK_CONFIG,
  translations: MOCK_TRANSLATIONS,
  rateLimits: limits && { five_hour: null, seven_day: null, seven_day_sonnet: null, ...limits },
});

async function render(limits: Partial<UsageLimits> | null): Promise<string | null> {
  const data = await paceWidget.getData(ctx(limits));
  return data && paceWidget.render(data, ctx(limits));
}

describe('paceWidget', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    stubSubscriptionEnv();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it('shows both windows', async () => {
    const out = await render({
      five_hour: limitAt(60, 4),
      seven_day: limitAt(42, 84),
    });
    expect(strip(out!)).toBe('Pace: 5h ⇡40% 7d ⇣8%');
  });

  it('shows the remaining window when the other is missing', async () => {
    expect(strip((await render({ seven_day: limitAt(50, 84) }))!)).toBe('Pace: 7d ±0%');
  });

  it('colors by how far usage runs ahead', async () => {
    const at = (utilization: number) => render({ five_hour: limitAt(utilization, 4) });
    const [behind, slight, far] = await Promise.all([at(10), at(25), at(60)]);
    const color = (s: string | null) => s!.match(/\x1b\[[0-9;]*m/)![0];
    expect(new Set([color(behind), color(slight), color(far)]).size).toBe(3);
  });

  it('hides without usable windows or a subscription quota', async () => {
    expect(await render(null)).toBeNull();
    expect(await render({ five_hour: { utilization: 60, resets_at: null } })).toBeNull();
    vi.stubEnv('ANTHROPIC_API_KEY', 'test');
    expect(await render({ five_hour: limitAt(60, 4) })).toBeNull();
  });
});
