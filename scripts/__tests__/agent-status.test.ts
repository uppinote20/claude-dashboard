/**
 * @handbook 8.1-test-structure
 * @covers scripts/widgets/agent-status.ts
 * @covers scripts/utils/subagents.ts
 * @covers scripts/utils/transcript-parser.ts
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdir, writeFile, rm, utimes } from 'fs/promises';
import path from 'path';
import os from 'os';
import type { WidgetContext } from '../types.js';
import { MOCK_CONFIG, MOCK_STDIN, MOCK_TRANSLATIONS, NOW, stripAnsi } from './fixtures.js';

const TEST_DIR = path.join(os.tmpdir(), 'claude-dashboard-agent-status-test');
const SESSION = path.join(TEST_DIR, 'session.jsonl');
const SUB_DIR = path.join(TEST_DIR, 'session', 'subagents');
const MINUTE = 60_000;
const ago = (ms: number) => new Date(NOW - ms).toISOString();

const ctx: WidgetContext = {
  stdin: { ...MOCK_STDIN, transcript_path: SESSION },
  config: MOCK_CONFIG,
  translations: MOCK_TRANSLATIONS,
  rateLimits: null,
};

const call = (id: string, msAgo: number, input: object) => ({
  type: 'assistant',
  timestamp: ago(msAgo),
  message: { content: [{ type: 'tool_use', id, name: 'Agent', input }] },
});
const launched = (id: string, msAgo: number) => ({
  type: 'user',
  timestamp: ago(msAgo),
  message: { content: [{ type: 'tool_result', tool_use_id: `call-${id}`, content: 'Async agent launched successfully.' }] },
  toolUseResult: { isAsync: true, status: 'async_launched', agentId: id },
});
const ended = (id: string, status = 'completed') => ({
  type: 'attachment',
  timestamp: ago(0),
  attachment: {
    type: 'queued_command',
    prompt: `<task-notification>\n<task-id>${id}</task-id>\n<status>${status}</status>\n</task-notification>`,
  },
});

/** A background agent launched `msAgo`, whose own transcript was last written `writtenMsAgo`. */
async function background(id: string, msAgo: number, writtenMsAgo: number, input: object) {
  const file = path.join(SUB_DIR, `agent-${id}.jsonl`);
  await writeFile(file, '{}\n');
  await utimes(file, (NOW - writtenMsAgo) / 1000, (NOW - writtenMsAgo) / 1000);
  return [call(`call-${id}`, msAgo, input), launched(id, msAgo)];
}

/** The widget's text without color codes, or null when it hides. */
async function show(records: object[]): Promise<string | null> {
  await writeFile(SESSION, records.map((r) => JSON.stringify(r)).join('\n') + '\n');
  const { agentStatusWidget } = await import('../widgets/agent-status.js');
  const data = await agentStatusWidget.getData(ctx);
  return data && stripAnsi(agentStatusWidget.render(data, ctx));
}

describe('agentStatus with background agents', () => {
  beforeEach(async () => {
    vi.resetModules();
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    vi.stubEnv('CLAUDE_CODE_SUBAGENT_MODEL', '');
    await mkdir(SUB_DIR, { recursive: true });
    vi.spyOn(os, 'homedir').mockReturnValue(TEST_DIR);
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    await rm(TEST_DIR, { recursive: true, force: true });
  });

  it('shows a background agent as running, not done, with its time since launch', async () => {
    const records = await background('a1', 125_000, 1_000, {
      subagent_type: 'Explore',
      description: 'Scan docs',
      model: 'opus',
    });
    expect(await show(records)).toMatch(/Agent: Explore\(Opus\): Scan docs 2m05s$/);
  });

  it('counts it as done once its end notification arrives', async () => {
    const records = [
      ...(await background('a1', 3 * MINUTE, 0, { subagent_type: 'Explore' })),
      ...(await background('a2', 2 * MINUTE, 0, { subagent_type: 'Plan' })),
    ];
    expect(await show(records)).toMatch(/Agent: Explore 3m00s \+1$/);
    vi.resetModules();
    expect(await show([...records, ended('a1')])).toMatch(/Agent: Plan 2m00s$/);
    vi.resetModules();
    expect(await show([...records, ended('a1'), ended('a2', 'killed')])).toBe('Agent: 2 done');
  });

  it('drops one that stopped writing without a notification, and never calls it done', async () => {
    const dead = await background('dead', 60 * MINUTE, 11 * MINUTE, { subagent_type: 'Explore' });
    expect(await show(dead)).toBeNull();
    vi.resetModules();
    const live = await background('live', 60 * MINUTE, 9 * MINUTE, { subagent_type: 'Plan' });
    expect(await show([...dead, ...live])).toMatch(/Agent: Plan 1h00m$/);
  });

  it('goes by the launch time while the agent has no transcript yet', async () => {
    const launch = [call('call-a1', 5_000, { subagent_type: 'Explore' }), launched('a1', 5_000)];
    expect(await show(launch)).toMatch(/Agent: Explore 5s$/);
  });

  it('shows a finished agent as running again once it is sent another message', async () => {
    const resume = {
      type: 'user',
      timestamp: ago(7_000),
      message: { content: [{ type: 'tool_result', tool_use_id: 'send', content: 'resumed' }] },
      toolUseResult: { success: true, resumedAgentId: 'a1' },
    };
    const send = { ...call('send', 8_000, { to: 'a1' }) };
    send.message.content[0].name = 'SendMessage';
    const finished = [...(await background('a1', 5 * MINUTE, 0, { subagent_type: 'Explore' })), ended('a1')];

    expect(await show(finished)).toBe('Agent: 1 done');
    vi.resetModules();
    expect(await show([...finished, send, resume])).toMatch(/Agent: Explore 7s$/);
    vi.resetModules();
    expect(await show([...finished, send, resume, ended('a1')])).toBe('Agent: 1 done');
  });

  it('shows the time of an agent the main thread waits on', async () => {
    expect(await show([call('fg', 42_000, { subagent_type: 'Explore' })])).toMatch(/Agent: Explore 42s$/);
  });
});
