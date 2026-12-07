import { describe, it, expect, vi, afterEach } from 'vitest'
import { createStore } from 'zustand/vanilla'
import { isStale, whenHydrated, singleFlight, STALE_AFTER_MS } from '../freshness'

afterEach(() => vi.useRealTimers())

describe('isStale', () => {
  it('treats a never-loaded cache as stale and ages by maxAge', () => {
    const now = 1_000_000
    expect(isStale(null, STALE_AFTER_MS, now)).toBe(true)
    expect(isStale(now - STALE_AFTER_MS + 1, STALE_AFTER_MS, now)).toBe(false)
    expect(isStale(now - STALE_AFTER_MS, STALE_AFTER_MS, now)).toBe(true)
  })
})

describe('whenHydrated', () => {
  it('resolves at once when the cache has loaded', async () => {
    const api = createStore(() => ({ _hasHydrated: true }))
    await expect(whenHydrated(api)).resolves.toBeUndefined()
  })

  it('waits for the cache to load', async () => {
    const api = createStore(() => ({ _hasHydrated: false }))
    let done = false
    const waiting = whenHydrated(api).then(() => (done = true))
    await Promise.resolve()
    expect(done).toBe(false)
    api.setState({ _hasHydrated: true })
    await waiting
    expect(done).toBe(true)
  })

  it('never blocks forever on a broken cache', async () => {
    vi.useFakeTimers()
    const api = createStore(() => ({ _hasHydrated: false }))
    const waiting = whenHydrated(api, 2000)
    vi.advanceTimersByTime(2000)
    await expect(waiting).resolves.toBeUndefined()
  })
})

describe('singleFlight', () => {
  it('shares a running request and allows a new one afterwards', async () => {
    let release: () => void = () => {}
    const fn = vi.fn(() => new Promise<void>((r) => (release = r)))
    const run = singleFlight(fn)
    const a = run()
    const b = run()
    expect(fn).toHaveBeenCalledTimes(1)
    release()
    await Promise.all([a, b])
    void run()
    expect(fn).toHaveBeenCalledTimes(2)
  })
})
