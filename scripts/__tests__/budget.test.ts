/**
 * @handbook 8.1-test-structure
 * @covers scripts/utils/budget.ts
 * @covers scripts/utils/inherited-cost.ts
 * @covers scripts/utils/transcript-parser.ts
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

/** The daily cost file */
let file: string;
/** Transcripts on disk by path */
let transcripts: Record<string, Buffer>;
/** Any other file by path: the saved parse state, and what is written aside but not in place yet */
let others: Record<string, string>;
/** Transcript bytes a render can still read before the next refresh kills it */
let bytesLeft: number;
let kill: () => void;
/** Reading a transcript fails, though it is there */
let unreadable: boolean;

const fsError = (code: string, path: string) => Object.assign(new Error(`${code}: ${path}`), { code });

function onDisk(path: string): Buffer {
  if (path.endsWith('budget.json')) return Buffer.from(file);
  if (path in transcripts) return transcripts[path];
  if (path in others) return Buffer.from(others[path]);
  throw fsError('ENOENT', path);
}

/** A killed process never gets to see what it asked for */
async function spendBytes(path: string, count: number): Promise<void> {
  if (!path.endsWith('.jsonl')) return;
  if (unreadable) throw fsError('EACCES', path);
  bytesLeft -= count;
  if (bytesLeft >= 0) return;
  kill();
  await new Promise(() => {});
}

vi.mock('fs/promises', () => ({
  mkdir: async () => undefined,
  readdir: async () => [],
  stat: async (path: string) => ({ size: onDisk(path).length }),
  readFile: async (path: string) => {
    const content = onDisk(path);
    await spendBytes(path, content.length);
    return content.toString();
  },
  open: async (path: string) => {
    const content = onDisk(path);
    return {
      read: async (buffer: Buffer, offset: number, length: number, position: number) => {
        await spendBytes(path, length);
        return { bytesRead: content.copy(buffer, offset, position, position + length) };
      },
      close: async () => undefined,
    };
  },
  writeFile: async (path: string, data: string) => { others[path] = data; },
  rename: async (from: string, to: string) => {
    if (to.endsWith('budget.json')) file = others[from];
    else others[to] = others[from];
    delete others[from];
  },
}));

/** One status line render at the given instant, in a fresh process; null if it was killed. */
async function render(
  instant: string,
  sessionId: string,
  cost: number,
  transcriptPath?: string,
  durationMs?: number,
): Promise<number | null> {
  vi.setSystemTime(new Date(instant));
  vi.stubGlobal('performance', { timeOrigin: Date.parse(instant) });
  vi.resetModules();
  const { recordCostAndGetDaily } = await import('../utils/budget.js');
  const killed = new Promise<null>((resolve) => { kill = () => resolve(null); });
  return Promise.race([killed, recordCostAndGetDaily({
    session_id: sessionId,
    cost: { total_cost_usd: cost, total_duration_ms: durationMs },
    transcript_path: transcriptPath,
  })]);
}

describe('daily cost', () => {
  beforeEach(() => {
    file = '';
    transcripts = {};
    others = {};
    bytesLeft = Infinity;
    unreadable = false;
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
      transcripts[`/t/${sessionId}.jsonl`] = Buffer.from(entries.map((e) => `${e}\n`).join(''));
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

    it('ignores a close that recorded no cost', async () => {
      save('old', request('old', '2026-12-10T10:00:00Z'), closed('old', 96), '{"type":"cost-state"}', request('old', '2026-12-24T10:00:00Z'));
      expect(await render('2026-12-24T10:01:00Z', 'old', 96.5, '/t/old.jsonl')).toBe(0.5);
    });

    it('leaves out what a session still running since an earlier day has spent', async () => {
      save('long', request('long', '2026-12-23T10:00:00Z'), request('long', '2026-12-24T08:00:00Z'));
      expect(await render('2026-12-24T10:00:00Z', 'long', 12, '/t/long.jsonl')).toBe(0);
      expect(await render('2026-12-24T10:01:00Z', 'long', 12.5, '/t/long.jsonl')).toBe(0.5);
    });

    it.each([
      ['by a subagent', request('long', '2026-12-23T10:00:00Z', { isSidechain: true })],
      ['before one without a timestamp', `${request('long', '2026-12-23T10:00:00Z')}\n{"type":"assistant"}`],
    ])('knows a request of an earlier day made %s', async (_, earlier) => {
      save('long', earlier, request('long', '2026-12-24T08:00:00Z'));
      expect(await render('2026-12-24T10:00:00Z', 'long', 12, '/t/long.jsonl')).toBe(0);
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

    it('asks again later when the transcript cannot be read, instead of counting the whole cost', async () => {
      save('old', request('old', '2026-12-10T10:00:00Z'), closed('old', 96), request('old', '2026-12-24T10:00:00Z'));
      unreadable = true;
      expect(await render('2026-12-24T10:01:00Z', 'old', 96.5, '/t/old.jsonl')).toBe(0);
      unreadable = false;
      expect(await render('2026-12-24T10:02:00Z', 'old', 96.5, '/t/old.jsonl')).toBe(0.5);
    });

    describe('with a transcript too long to read before the next refresh', () => {
      const MB = 1024 * 1024;
      const filler = Array.from({ length: 24 }, () => JSON.stringify({ type: 'system', content: 'x'.repeat(MB) }));
      const today = '2026-12-24T10:00:00Z';

      beforeEach(() => {
        bytesLeft = 20 * MB;
      });

      it.each([
        ['a resumed session', 96.5, 0.5, [request('s', '2026-12-10T10:00:00Z'), closed('s', 96)], [request('s', today)]],
        ['a session closed further on', 96.5, 0.5, [request('s', '2026-12-10T10:00:00Z')], [closed('s', 96), request('s', today)]],
        ['a fork', 96.5, 0, [request('s', '2026-12-10T10:00:00Z')], [request('s', today)]],
        ['a branch', 0.5, 0.5, [copied('s', '2026-12-10T10:00:00Z')], [request('s', today)]],
        ['a session with its only request early on', 0.5, 0.5, [request('s', today)], []],
      ])('goes on where the last render was killed, for %s', async (_, cost, spentToday, before, after) => {
        save('s', ...before, ...filler, ...after);

        expect(await render('2026-12-24T10:01:00Z', 's', cost, '/t/s.jsonl')).toBeNull();
        expect(file).toBe('');

        bytesLeft = 20 * MB;
        expect(await render('2026-12-24T10:01:01Z', 's', cost, '/t/s.jsonl')).toBe(spentToday);
        expect(await render('2026-12-24T10:02:00Z', 's', cost + 1, '/t/s.jsonl')).toBe(spentToday + 1);
      });

      it('goes by the day it is when the scan is done', async () => {
        save('s', request('s', '2026-12-23T23:50:00Z'), ...filler);
        expect(await render('2026-12-23T23:59:59Z', 's', 12, '/t/s.jsonl')).toBeNull();

        bytesLeft = 20 * MB;
        expect(await render('2026-12-24T00:00:01Z', 's', 12, '/t/s.jsonl')).toBe(0);
      });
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
