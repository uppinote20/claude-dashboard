/**
 * @handbook 8.1-test-structure
 * @covers scripts/utils/limit-history.ts
 * @covers scripts/widgets/depletion-time.ts
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'fs/promises';
import path from 'path';
import os from 'os';
import type { UsageLimits } from '../types.js';
import { NOW, limitAt, limitsCtx, stripAnsi, stubSubscriptionEnv } from './fixtures.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
let home: string;
/** The history files, one per account. */
async function files(): Promise<string[]> {
  const dir = path.join(home, '.cache', 'claude-dashboard');
  return (await readdir(dir)).filter((name) => name.startsWith('limit-history-')).map((name) => path.join(dir, name));
}

/** Move the clock to `ms` from NOW and render as a new status line process. */
async function at(ms: number, five_hour: UsageLimits['five_hour'], seven_day: UsageLimits['seven_day'] = null) {
  vi.setSystemTime(NOW + ms);
  vi.resetModules();
  const { depletionTimeWidget } = await import('../widgets/depletion-time.js');
  const ctx = limitsCtx({ five_hour, seven_day });
  const data = await depletionTimeWidget.getData(ctx);
  return data && stripAnsi(depletionTimeWidget.render(data, ctx));
}
const samples = async (): Promise<[number, number][][]> =>
  Object.values(JSON.parse(await readFile((await files())[0], 'utf-8')).data);

describe('depletionTime with a usage history', () => {
  beforeEach(async () => {
    home = await mkdtemp(path.join(os.tmpdir(), 'cd-limit-history-'));
    vi.spyOn(os, 'homedir').mockReturnValue(home);
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    stubSubscriptionEnv();
    vi.stubEnv('CLAUDE_CONFIG_DIR', '');
  });
  afterEach(async () => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    await rm(home, { recursive: true, force: true });
  });

  // The 5h window ends 5h after NOW in these, so `ms` is also the time since it began.
  const used = (percent: number) => limitAt(percent, 5);

  it('warns about a burst that the average over the window still hides', async () => {
    // Quiet for 3 hours at 5%, then 25 points in 20 minutes: far behind an even spend (67%).
    for (let m = 15; m <= 180; m += 15) expect(await at(m * MINUTE, used(5))).toBeNull();
    // 12 points in 30 minutes would leave the other 83 for over 3 hours, past the reset
    expect(await at(190 * MINUTE, used(17))).toBeNull();
    // 25 points over the last 30 minutes leave 84 minutes for the other 70, before the reset in 100
    expect(await at(200 * MINUTE, used(30))).toContain('~1h24m to 5h');
  });

  it('says nothing about the same usage spread evenly', async () => {
    for (let m = 15; m <= 200; m += 5) expect(await at(m * MINUTE, used(Math.floor((m / 200) * 30)))).toBeNull();
  });

  it('keeps the average as a floor: a pause does not clear a warning', async () => {
    await at(20 * MINUTE, used(60));
    expect(await at(60 * MINUTE, used(60))).toContain('~40m to 5h');
  });

  it('works from the average alone without a history', async () => {
    expect(await at(60 * MINUTE, used(60))).toContain('~40m to 5h');
  });

  it('judges the weekly window by the last day, not by the last busy hour', async () => {
    const week = (percent: number) => limitAt(percent, 7 * 24);
    for (let h = 9; h <= 72; h += 3) await at(h * HOUR, null, week(20));
    // 4 points in an hour would empty the week in under a day; over the last day they are little
    expect(await at(73 * HOUR, null, week(24))).toBeNull();
    // 40 points within the day are not
    expect(await at(90 * HOUR, null, week(60))).toContain('to 7d');
  });

  it('does not take old figures from an idle session for a fall and a new burst', async () => {
    for (let m = 60; m <= 180; m += 10) {
      await at(m * MINUTE, used(40));
      await at(m * MINUTE + 5_000, used(20));
    }
    expect((await samples())[0].map(([, u]) => u)).not.toContain(20);
    expect(await at(181 * MINUTE, used(40))).toBeNull();
  });

  it('starts over with a new window and drops the ended one', async () => {
    await at(4 * HOUR, used(90));
    expect(await at(5 * HOUR + 20 * MINUTE, limitAt(3, 10))).toBeNull();
    expect(await samples()).toHaveLength(1);
  });

  it('takes a reset reported a second apart for the same window', async () => {
    const early = { utilization: 5, resets_at: new Date(NOW + 5 * HOUR - 1_000).toISOString() };
    await at(60 * MINUTE, used(5));
    await at(70 * MINUTE, early);
    expect(await samples()).toHaveLength(1);
  });

  it('keeps accounts apart whose windows reset at the same time', async () => {
    const as = (account: string) => vi.stubEnv('CLAUDE_CONFIG_DIR', path.join(home, account));
    as('busy');
    await at(150 * MINUTE, used(5));
    expect(await at(180 * MINUTE, used(60))).not.toBeNull();
    // After the busy account's 5% half an hour ago, 30% would look like a burst.
    as('calm');
    expect(await at(180 * MINUTE, used(30))).toBeNull();
    expect(await files()).toHaveLength(2);
  });

  it('stays small however long it runs', async () => {
    for (let m = 15; m <= 75; m += 1) await at(m * MINUTE, used(10));
    expect((await samples())[0].length).toBeLessThanOrEqual(32);
  });

  it('recovers from an unreadable file', async () => {
    await at(60 * MINUTE, used(10));
    await writeFile((await files())[0], '{"data":{"5h@');
    expect(await at(70 * MINUTE, used(60))).toContain('to 5h');
    expect(await samples()).toHaveLength(1);
  });
});
