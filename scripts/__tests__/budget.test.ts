/**
 * @handbook 8.1-test-structure
 * @covers scripts/utils/budget.ts
 * @covers scripts/utils/inherited-cost.ts
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

let file: string;
/** Written aside, not in place yet */
let written: string;
/** Transcripts on disk by path */
let transcripts: Record<string, string>;
vi.mock('fs/promises', () => ({
  mkdir: async () => undefined,
  readFile: async (path: string) => {
    if (!path.endsWith('.jsonl')) return file;
    if (path in transcripts) return transcripts[path];
    throw Object.assign(new Error(`ENOENT: ${path}`), { code: 'ENOENT' });
  },
  writeFile: async (_path: string, data: string) => { written = data; },
  rename: async () => { file = written; },
}));

/** One status line render at the given instant, in a fresh process. */
async function render(
  instant: string,
  sessionId: string,
  cost: number,
  transcriptPath?: string,
  durationMs?: number,
): Promise<number> {
  vi.setSystemTime(new Date(instant));
  vi.stubGlobal('performance', { timeOrigin: Date.parse(instant) });
  vi.resetModules();
  const { recordCostAndGetDaily } = await import('../utils/budget.js');
  return recordCostAndGetDaily({
    session_id: sessionId,
    cost: { total_cost_usd: cost, total_duration_ms: durationMs },
    transcript_path: transcriptPath,
  });
}

describe('daily cost', () => {
  beforeEach(() => {
    file = '';
    transcripts = {};
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it.each([
    ['UTC', '+00:00'],
    ['Asia/Tokyo', '+09:00'],
    ['Asia/Kolkata', '+05:30'],
    ['America/Los_Angeles', '-08:00'],
    ['Pacific/Kiritimati', '+14:00'],
  ])('starts a new day at local midnight in %s', async (zone, offset) => {
    vi.stubEnv('TZ', zone);

    expect(await render(`2026-12-23T00:30:00${offset}`, 'a', 1)).toBe(1);
    expect(await render(`2026-12-23T23:30:00${offset}`, 'b', 2)).toBe(3);
    expect(await render(`2026-12-24T00:30:00${offset}`, 'c', 4)).toBe(4);
  });

  it('adds only the new spending of a session that runs past midnight', async () => {
    vi.stubEnv('TZ', 'Asia/Tokyo');

    expect(await render('2026-12-23T22:00:00+09:00', 'a', 3)).toBe(3);
    expect(await render('2026-12-24T08:30:00+09:00', 'a', 3)).toBe(0);
    expect(await render('2026-12-24T09:01:00+09:00', 'a', 3.5)).toBe(0.5);
    expect(await render('2026-12-25T09:00:00+09:00', 'b', 1)).toBe(1);
    expect(await render('2026-12-25T09:05:00+09:00', 'a', 4)).toBe(1.5);
  });

  it('goes by one name for a session without an id', async () => {
    vi.stubEnv('TZ', 'UTC');
    expect(await render('2026-12-23T10:00:00Z', '', 1)).toBe(1);
    expect(await render('2026-12-23T10:01:00Z', '', 1.5)).toBe(1.5);
    expect(JSON.parse(file).sessions).toEqual({ default: 1.5 });
  });

  it('keeps the newest 1000 sessions over a day change', async () => {
    vi.stubEnv('TZ', 'UTC');
    const sessions = Object.fromEntries(Array.from({ length: 1001 }, (_, i) => [`s${i}`, 1]));
    file = JSON.stringify({ date: '2026-12-23', dailyTotal: 1001, sessions });

    await render('2026-12-24T12:00:00Z', 's1000', 2);

    const saved = JSON.parse(file);
    expect(saved.dailyTotal).toBe(1);
    expect(Object.keys(saved.sessions)).toHaveLength(1000);
    expect(saved.sessions).not.toHaveProperty('s0');
  });

  it('counts a session as newest by its last spending, not by when it started', async () => {
    vi.stubEnv('TZ', 'UTC');
    // `old` started first and is still running
    const sessions = Object.fromEntries(['old', ...Array.from({ length: 1000 }, (_, i) => `s${i}`)].map((id) => [id, 1]));
    file = JSON.stringify({ date: '2026-12-23', dailyTotal: 1001, sessions });

    expect(await render('2026-12-23T23:00:00Z', 'old', 5)).toBe(1005);
    expect(await render('2026-12-24T01:00:00Z', 'old', 6)).toBe(1);
  });

  // What Claude Code 2.1.357 was seen to write and report for each way of opening a session
  describe('a session id seen for the first time', () => {
    const request = (sessionId: string, timestamp: string, extra: object = {}) =>
      JSON.stringify({ type: 'assistant', sessionId, timestamp, message: { role: 'assistant' }, ...extra });
    /** An entry `/branch` copied: rewritten to the new id, marked with where it came from */
    const copied = (sessionId: string, timestamp: string) =>
      request(sessionId, timestamp, { forkedFrom: { sessionId: 'origin', messageUuid: 'u' } });
    /** Left behind when a session is closed; opening the file again restores the cost from it */
    const closed = (sessionId: string, totalCostUSD: number) =>
      JSON.stringify({ type: 'cost-state', sessionId, totalCostUSD });
    const save = (sessionId: string, ...entries: string[]) => {
      transcripts[`/t/${sessionId}.jsonl`] = entries.map((e) => `${e}\n`).join('');
    };

    beforeEach(() => {
      vi.stubEnv('TZ', 'UTC');
    });

    it('counts the first cost of a new session in full', async () => {
      expect(await render('2026-12-24T10:00:00Z', 'new', 0, '/t/new.jsonl')).toBe(0);
      save('new', request('new', '2026-12-24T10:01:00Z'));
      expect(await render('2026-12-24T10:01:05Z', 'new', 0.5, '/t/new.jsonl')).toBe(0.5);
      expect(await render('2026-12-24T10:02:00Z', 'new', 0.75, '/t/new.jsonl')).toBe(0.75);
    });

    it('counts in full a session opened yesterday whose first request is today', async () => {
      expect(await render('2026-12-23T22:00:00Z', 'idle', 0, '/t/idle.jsonl')).toBe(0);
      save('idle', request('idle', '2026-12-24T09:00:00Z'));
      expect(await render('2026-12-24T09:00:05Z', 'idle', 0.5, '/t/idle.jsonl')).toBe(0.5);
    });

    it('adds only what a forked session spends itself', async () => {
      expect(await render('2026-12-24T09:00:00Z', 'other', 0.25)).toBe(0.25);
      // No transcript until the first request, yet the origin's cost is already there
      expect(await render('2026-12-24T10:00:00Z', 'fork', 96, '/t/fork.jsonl')).toBe(0.25);
      // The copied entries carry the new id and no trace of the origin
      save('fork', request('fork', '2026-12-10T10:00:00Z'), request('fork', '2026-12-24T10:01:00Z'));
      expect(await render('2026-12-24T10:01:05Z', 'fork', 96.5, '/t/fork.jsonl')).toBe(0.75);
    });

    it('leaves out the cost a fork restored from the origin it copied whole', async () => {
      // The other kind of fork: entries keep the origin's id, its cost-state among them
      const origin = [request('origin', '2026-12-24T08:00:00Z'), closed('origin', 96), request('origin', '2026-12-24T09:00:00Z')];
      save('fork', ...origin);
      expect(await render('2026-12-24T10:00:00Z', 'fork', 96, '/t/fork.jsonl')).toBe(0);
      save('fork', ...origin, request('fork', '2026-12-24T10:01:00Z'));
      expect(await render('2026-12-24T10:01:05Z', 'fork', 96.5, '/t/fork.jsonl')).toBe(0.5);
    });

    it('leaves out the cost of a fork first seen after its first request', async () => {
      save('fork', request('fork', '2026-12-10T10:00:00Z'), request('fork', '2026-12-24T10:01:00Z'));
      expect(await render('2026-12-24T10:01:05Z', 'fork', 96.5, '/t/fork.jsonl')).toBe(0);
      expect(await render('2026-12-24T10:02:00Z', 'fork', 97, '/t/fork.jsonl')).toBe(0.5);
    });

    it('adds only what a resumed session spends from then on', async () => {
      save('old', request('old', '2026-12-10T10:00:00Z'), closed('old', 96));
      expect(await render('2026-12-24T10:00:00Z', 'old', 96, '/t/old.jsonl')).toBe(0);
      expect(await render('2026-12-24T10:01:00Z', 'old', 96.5, '/t/old.jsonl')).toBe(0.5);
    });

    it('counts from the last time it was closed when a resumed session is first seen later', async () => {
      save('old',
        request('old', '2026-12-10T10:00:00Z'), closed('old', 40),
        request('old', '2026-12-12T10:00:00Z'), closed('old', 96),
        request('old', '2026-12-24T10:00:00Z'));
      expect(await render('2026-12-24T10:01:00Z', 'old', 96.5, '/t/old.jsonl')).toBe(0.5);
    });

    it('leaves out what a session still running since an earlier day has spent', async () => {
      save('long', request('long', '2026-12-23T10:00:00Z'), request('long', '2026-12-24T08:00:00Z'));
      expect(await render('2026-12-24T10:00:00Z', 'long', 12, '/t/long.jsonl')).toBe(0);
      expect(await render('2026-12-24T10:01:00Z', 'long', 12.5, '/t/long.jsonl')).toBe(0.5);
    });

    it('goes by the local day, not the UTC one', async () => {
      vi.stubEnv('TZ', 'Asia/Tokyo');
      save('night', request('night', '2026-12-24T00:30:00+09:00'));
      expect(await render('2026-12-24T08:00:00+09:00', 'night', 1, '/t/night.jsonl')).toBe(1);
    });

    it('counts the first request of a branch, whose cost starts at zero', async () => {
      save('branch', copied('branch', '2026-12-10T10:00:00Z'));
      expect(await render('2026-12-24T10:00:00Z', 'branch', 0, '/t/branch.jsonl')).toBe(0);
      save('branch', copied('branch', '2026-12-10T10:00:00Z'), request('branch', '2026-12-24T10:01:00Z'));
      expect(await render('2026-12-24T10:01:05Z', 'branch', 0.5, '/t/branch.jsonl')).toBe(0.5);
    });

    it('ignores a cost that comes before the session\'s own first request', async () => {
      save('branch', copied('branch', '2026-12-24T09:00:00Z'));
      expect(await render('2026-12-24T10:00:00Z', 'branch', 96, '/t/branch.jsonl')).toBe(0);
      expect(await render('2026-12-24T10:00:01Z', 'branch', 96, '/t/branch.jsonl')).toBe(0);
      save('branch', copied('branch', '2026-12-24T09:00:00Z'), request('branch', '2026-12-24T10:01:00Z'));
      expect(await render('2026-12-24T10:01:05Z', 'branch', 0.5, '/t/branch.jsonl')).toBe(0.5);
    });

    it('takes a cost the mod reports before it knows the transcript as inherited', async () => {
      vi.stubEnv('CLAUDE_DASHBOARD_MOD', '1');
      expect(await render('2026-12-24T10:00:00Z', 'fork', 96)).toBe(0);
      expect(await render('2026-12-24T10:01:00Z', 'fork', 96.5, '/t/fork.jsonl')).toBe(0.5);
    });

    it('ignores text that only looks like an entry, and broken lines', async () => {
      const quoted = JSON.stringify({ type: 'user', sessionId: 'new', message: { content: closed('new', 50) } });
      save('new', quoted, '{"type":"cost-state","sessionId":"new",', request('new', '2026-12-24T10:01:00Z'));
      expect(await render('2026-12-24T10:01:05Z', 'new', 0.5, '/t/new.jsonl')).toBe(0.5);
    });
  });

  // What Claude Code 2.1.357 was seen to report around `kill -9` and `--resume`: the same id, and a
  // cost and duration that go on from the last close, or from 0 if the session never was closed
  describe('a session whose cost starts over', () => {
    /**
     * A render of session `s` sent at a time of day, by the count that started at another.
     * `lateMs` is how long its process took to start.
     */
    const at = (time: string, started: string, cost: number, lateMs = 0) => {
      const sent = Date.parse(`2026-12-24T${time}Z`);
      return render(new Date(sent + lateMs).toISOString(), 's', cost, undefined, sent - Date.parse(`2026-12-24T${started}Z`));
    };
    /** A render by the mod, which reports 0 while it does not know the cost, and a start of its own */
    const mod = async (time: string, started: string, cost: number) => {
      vi.stubEnv('CLAUDE_DASHBOARD_MOD', '1');
      try {
        return await at(time, started, cost);
      } finally {
        vi.stubEnv('CLAUDE_DASHBOARD_MOD', undefined);
      }
    };

    beforeEach(() => {
      vi.stubEnv('TZ', 'UTC');
    });

    it('counts from the first request after a kill', async () => {
      expect(await at('10:00:00', '09:00:00', 50)).toBe(50);
      expect(await at('10:05:00', '10:05:00', 0)).toBe(50);
      expect(await at('10:06:00', '10:05:00', 0.5)).toBe(50.5);
      expect(await at('10:07:00', '10:05:00', 0.75)).toBe(50.75);
    });

    it('counts from the cost of the last close when the killed session had one', async () => {
      expect(await at('10:00:00', '09:00:00', 50)).toBe(50);
      expect(await at('10:05:00', '09:30:00', 40)).toBe(50);
      expect(await at('10:06:00', '09:30:00', 40.5)).toBe(50.5);
    });

    it('tells a restart even when the killed process ran for a few seconds only', async () => {
      expect(await at('10:00:00', '09:00:00', 40)).toBe(40);
      expect(await at('10:05:00', '09:04:00', 40)).toBe(40);
      expect(await at('10:05:03', '09:04:00', 40.5)).toBe(40.5);
      expect(await at('10:05:05', '09:04:05', 40)).toBe(40.5);
      expect(await at('10:05:08', '09:04:05', 40.5)).toBe(41);
    });

    it('counts in full a request that costs more than the session had before the kill', async () => {
      expect(await at('10:00:00', '09:59:00', 0.25)).toBe(0.25);
      expect(await at('10:01:00', '10:01:00', 0)).toBe(0.25);
      expect(await at('10:02:00', '10:01:00', 1)).toBe(1.25);
      expect(await at('10:03:00', '10:03:00', 0)).toBe(1.25);
      expect(await at('10:04:00', '10:03:00', 2)).toBe(3.25);
    });

    it.each([
      ['at once', 0],
      ['by a process slow to start', 8000],
      ['too late to tell it from a restart', 60_000],
    ])('adds nothing for a render that comes out of order, %s', async (_, lateMs) => {
      expect(await at('10:00:05', '09:00:00', 50)).toBe(50);
      expect(await at('10:00:04', '09:00:00', 49, lateMs)).toBe(50);
      expect(await at('10:02:00', '09:00:00', 50.5)).toBe(50.5);
    });

    it('adds nothing for a late render of the process that was killed', async () => {
      expect(await at('10:00:00', '09:00:00', 50)).toBe(50);
      expect(await at('10:00:20', '10:00:20', 0)).toBe(50);
      expect(await at('09:59:59', '09:00:00', 49)).toBe(50);
      expect(await at('10:01:00', '10:00:20', 0.5)).toBe(50.5);
    });

    it('counts both terminals a session is open in', async () => {
      expect(await at('10:00:00', '09:00:00', 50)).toBe(50);
      expect(await at('10:05:00', '10:05:00', 0)).toBe(50);
      expect(await at('10:06:00', '09:00:00', 50)).toBe(50);
      expect(await at('10:07:00', '10:05:00', 0.5)).toBe(50.5);
      expect(await at('10:08:00', '09:00:00', 50.25)).toBe(50.75);
      expect(await at('10:09:00', '10:05:00', 0.5)).toBe(50.75);
      expect(await at('10:10:00', '09:00:00', 50.25)).toBe(50.75);
    });

    it('goes on counting a session closed and opened again', async () => {
      expect(await at('10:00:00', '09:00:00', 50)).toBe(50);
      // Closing may spend a little after the last render
      expect(await at('11:00:00', '10:00:00', 50.25)).toBe(50.25);
      expect(await at('10:00:00', '09:00:00', 50)).toBe(50.25);
      expect(await at('11:01:00', '10:00:00', 50.5)).toBe(50.5);
    });

    it('adds nothing for late renders of a process closed before the session was opened again', async () => {
      expect(await at('09:30:00', '09:00:00', 40)).toBe(40);
      expect(await at('10:00:00', '09:00:00', 50)).toBe(50);
      expect(await at('10:05:00', '09:04:00', 50)).toBe(50);
      expect(await at('09:30:00', '09:00:00', 40)).toBe(50);
      expect(await at('09:45:00', '09:00:00', 45)).toBe(50);
      expect(await at('10:06:00', '09:04:00', 50.5)).toBe(50.5);
    });

    it('counts the last request before a close once when its render comes after the session is opened again', async () => {
      expect(await at('09:30:00', '09:00:00', 40)).toBe(40);
      expect(await at('10:05:00', '09:04:00', 50)).toBe(50);
      expect(await at('10:00:00', '09:00:00', 50)).toBe(50);
    });

    it('lets the mod go on counting a session closed and opened again', async () => {
      expect(await at('10:00:00', '09:00:00', 50)).toBe(50);
      expect(await at('10:05:00', '09:04:00', 50)).toBe(50);
      expect(await mod('10:06:00', '09:00:00', 50.5)).toBe(50.5);
      expect(await at('10:06:00', '09:04:00', 50.5)).toBe(50.5);
    });

    it('does not take a resumed cost for one that grew from an earlier, lower count', async () => {
      expect(await at('09:00:30', '09:00:00', 0.5)).toBe(0.5);
      expect(await at('09:01:00', '09:01:00', 0)).toBe(0.5);
      expect(await at('10:00:00', '09:01:00', 55)).toBe(55.5);
      // Killed, and back at the cost of a close in between
      expect(await at('10:05:00', '09:30:00', 50)).toBe(55.5);
      expect(await at('10:06:00', '09:30:00', 50.5)).toBe(56);
    });

    it('starts over on the next day too', async () => {
      file = JSON.stringify({
        date: '2026-12-23', dailyTotal: 50,
        sessions: { s: 50 }, starts: { s: Date.parse('2026-12-23T22:00:00Z'), gone: 1 },
      });
      expect(await at('10:00:00', '10:00:00', 0)).toBe(0);
      expect(await at('10:01:00', '10:00:00', 0.5)).toBe(0.5);
      expect(JSON.parse(file).starts).not.toHaveProperty('gone');
    });

    it('does not let the mod start a session over', async () => {
      expect(await at('10:00:00', '09:00:00', 50)).toBe(50);
      expect(await mod('10:05:00', '10:05:00', 0)).toBe(50);
      expect(await mod('10:06:00', '10:05:00', 50.25)).toBe(50.25);
    });

    it('leaves a session that started over to the status line', async () => {
      expect(await at('10:00:00', '09:00:00', 50)).toBe(50);
      expect(await at('10:05:00', '10:05:00', 0)).toBe(50);
      expect(await mod('10:06:00', '09:00:00', 0.5)).toBe(50);
      expect(await at('10:06:00', '10:05:00', 0.5)).toBe(50.5);
      expect(await mod('10:07:00', '09:00:00', 51)).toBe(50.5);
    });

    it('waits for the old cost to be passed when it cannot tell', async () => {
      // Recorded by an older version, without a start
      file = JSON.stringify({ date: '2026-12-24', dailyTotal: 50, sessions: { s: 50 } });
      expect(await at('10:00:00', '09:00:00', 49)).toBe(50);
      expect(await at('10:01:00', '09:00:00', 50.5)).toBe(50.5);
      expect(await at('10:05:00', '10:05:00', 0)).toBe(50.5);
      expect(await at('10:06:00', '10:05:00', 0.5)).toBe(51);
      // An older Claude Code, which sends no duration
      expect(await render('2026-12-24T11:00:00Z', 'old', 2)).toBe(53);
      expect(await render('2026-12-24T11:01:00Z', 'old', 1)).toBe(53);
      expect(await render('2026-12-24T11:02:00Z', 'old', 3)).toBe(54);
    });

    it('keeps costs an older version can go on from', async () => {
      await at('10:00:00', '09:00:00', 50);
      await at('10:05:00', '10:05:00', 0);
      await at('10:06:00', '10:05:00', 0.5);
      const { sessions } = JSON.parse(file);
      expect(sessions.s).toBe(50);
      expect(Object.values(sessions).every((cost) => typeof cost === 'number')).toBe(true);
    });
  });
});
