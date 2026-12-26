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

// Under the 60s ticker (register.tsx), so an idle band re-reads on every tick, not every other one.
const WINDOW_TTL_MS = 50_000

export class BandWindowCache {
  #entry: { sessionId: string; model: string; window: number; readAt: number } | null = null

  /**
   * The cached window for this session and model, reading it through `readWindow` when needed.
   * Until a response arrives in this process (`isSettled` false) Claude Code may still report the
   * model's full window, also for a resumed session that already has tokens: such a reading is used
   * but not kept. A failed or empty read leaves the last window standing, or none (the caller falls
   * back to the snapshot), and the next render retries.
   */
  async windowFor(
    key: BandWindowKey,
    isSettled: boolean,
    readWindow: () => Promise<number | undefined>,
  ): Promise<number | undefined> {
    const entry = this.#entry
    const known = entry?.sessionId === key.sessionId && entry.model === key.model ? entry : undefined
    if (known && Date.now() - known.readAt < WINDOW_TTL_MS) return known.window
    const window = await readWindow()
    if (window === undefined || window <= 0) return known?.window
    if (isSettled) this.#entry = { sessionId: key.sessionId, model: key.model, window, readAt: Date.now() }
    return window
  }

  reset(): void {
    this.#entry = null
  }
}
