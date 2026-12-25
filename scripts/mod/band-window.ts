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
   * Before the first measured context (`hasMeasuredContext` false) the window may still be the model's
   * full one, so nothing is read or cached then and the caller falls back to the snapshot. A failed or
   * empty read is not cached either: the caller falls back now and the next tick may retry.
   */
  async windowFor(
    key: BandWindowKey,
    hasMeasuredContext: boolean,
    readWindow: () => Promise<number | undefined>,
  ): Promise<number | undefined> {
    const entry = this.#entry
    if (entry && entry.sessionId === key.sessionId && entry.model === key.model) return entry.window
    if (!hasMeasuredContext) return undefined
    const window = await readWindow()
    if (window === undefined || window <= 0) return undefined
    this.#entry = { sessionId: key.sessionId, model: key.model, window }
    return window
  }

  reset(): void {
    this.#entry = null
  }
}
