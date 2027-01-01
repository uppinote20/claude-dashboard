/**
 * The band's context window: Claude Code measures auto-compact against a smaller window than the model's
 * full one, and only `$.session.usage({ breakdown: 'summary' })` reports it (`rawMaxTokens`) - the same
 * figure the statusLine uses. Reading the breakdown costs 0.1s and more on a long session, so the band
 * caches it per session and model instead of reading it for every render. The cached window expires, so
 * an auto-compact window changed mid-session reaches the band too.
 * @handbook 9.1-mod-renderer-subprocess
 * @tested scripts/__tests__/mod-band-window.test.ts
 */
export interface BandWindowKey {
  sessionId: string
  model: string
}

export type BandWindowEvent =
  | { type: 'turn.step'; agentId?: string }
  | { type: 'session.measure' }
  | { type: 'session.switch' }

// Under the 60s ticker (register.tsx), so an idle band re-reads on every tick, not every other one.
const WINDOW_TTL_MS = 50_000

export class BandWindowCache {
  #entry: { sessionId: string; model: string; window: number; readAt: number } | null = null
  // Whether the main loop has answered since this session started or was resumed here. Neither tokens nor
  // session.measure can tell: a resumed session has both before its first response, while the window
  // reported is still the model's full one.
  #settled = false

  get isSettled(): boolean {
    return this.#settled
  }

  /**
   * Updates settlement state from mod lifecycle events:
   * - `session.measure` and subagent `turn.step` (`agentId` present) do not settle the window.
   * - A finished main-loop `turn.step` (`agentId` absent) settles the window.
   * - `session.switch` clears both the cached window and settlement state.
   */
  onEvent(event: BandWindowEvent): void {
    if (event.type === 'session.switch') {
      this.reset()
    } else if (event.type === 'turn.step' && !event.agentId) {
      this.#settled = true
    }
  }

  /**
   * The cached window for this session and model, reading it through `readWindow` when needed.
   * Until a main-loop response arrives in this session (`isSettled` false) Claude Code may still
   * report the model's full window, also for a resumed session that already has tokens: such a
   * reading is used but not kept. A failed or empty read leaves the last window standing, or none
   * (the caller falls back to the snapshot), and the next render retries.
   */
  async windowFor(
    key: BandWindowKey,
    readWindow: () => Promise<number | undefined>,
  ): Promise<number | undefined> {
    const entry = this.#entry
    const known = entry?.sessionId === key.sessionId && entry.model === key.model ? entry : undefined
    if (known && Date.now() - known.readAt < WINDOW_TTL_MS) return known.window
    const window = await readWindow()
    if (window === undefined || window <= 0) return known?.window
    if (this.#settled) this.#entry = { sessionId: key.sessionId, model: key.model, window, readAt: Date.now() }
    return window
  }

  reset(): void {
    this.#entry = null
    this.#settled = false
  }
}
