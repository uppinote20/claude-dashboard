/**
 * The band's context window: Claude Code measures auto-compact against a smaller window than the model's
 * full one, and only `$.session.usage({ breakdown: 'summary' })` reports it (`rawMaxTokens`) - the same
 * figure the statusLine uses. Reading the breakdown costs 0.1s and more on a long session, so the band
 * reads it once and caches it per session and model instead of on every tick.
 * @handbook 9.1-mod-renderer-subprocess
 * @tested scripts/__tests__/mod-band-window.test.ts
 */
export interface BandWindowKey {
  sessionId: string
  model: string
}

export class BandWindowCache {
  #entry: { sessionId: string; model: string; window: number } | null = null

  /**
   * The cached window for this session and model, reading it through `readWindow` when needed.
   * Until a response arrives in this process (`isSettled` false) Claude Code may still report the
   * model's full window, also for a resumed session that already has tokens: such a reading is used
   * but not kept. A failed or empty read is not kept either: the caller falls back to the snapshot
   * now and the next render retries.
   */
  async windowFor(
    key: BandWindowKey,
    isSettled: boolean,
    readWindow: () => Promise<number | undefined>,
  ): Promise<number | undefined> {
    const entry = this.#entry
    if (entry && entry.sessionId === key.sessionId && entry.model === key.model) return entry.window
    const window = await readWindow()
    if (window === undefined || window <= 0) return undefined
    if (isSettled) this.#entry = { sessionId: key.sessionId, model: key.model, window }
    return window
  }

  reset(): void {
    this.#entry = null
  }
}
