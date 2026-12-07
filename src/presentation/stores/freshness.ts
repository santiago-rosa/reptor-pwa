import type { StoreApi } from 'zustand'

/**
 * Cache freshness for the athlete's persisted lists (P22.2, ADR 26): pages render the cache
 * immediately and refresh quietly, instead of refetching on every visit.
 */

/** Opening a page refetches only when the cache is older than this. */
export const STALE_AFTER_MS = 2 * 60 * 1000
/** Coming back to the app (focus) or online refreshes anything older than this. */
export const FOCUS_REFRESH_AFTER_MS = 30 * 1000

export function isStale(lastFetchedAt: number | null, maxAgeMs: number, now = Date.now()): boolean {
  return lastFetchedAt == null || now - lastFetchedAt >= maxAgeMs
}

/**
 * Resolves once a persisted store has loaded its IndexedDB cache. Fetching before that lets the
 * (older) cache overwrite the fresh result when it lands. Gives up waiting after `timeoutMs`, so a
 * broken cache can never block loading.
 */
export function whenHydrated<S extends { _hasHydrated: boolean }>(api: StoreApi<S>, timeoutMs = 2000): Promise<void> {
  if (api.getState()._hasHydrated) return Promise.resolve()
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer)
      unsubscribe()
      resolve()
    }
    const timer = setTimeout(done, timeoutMs)
    const unsubscribe = api.subscribe((s) => {
      if (s._hasHydrated) done()
    })
  })
}

/** Callers that arrive while a request is running share it, so a page and a focus event never double-fetch. */
export function singleFlight(fn: () => Promise<void>): () => Promise<void> {
  let running: Promise<void> | null = null
  return () => (running ??= fn().finally(() => (running = null)))
}
