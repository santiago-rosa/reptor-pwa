import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { CHECK_EVERY_MS, FRESH_START_MS, registerAppUpdates } from '../registerAppUpdates'
import { useAppUpdateStore } from '../../stores/appUpdateStore'

type Options = Parameters<Parameters<typeof registerAppUpdates>[0]>[0]

const setup = () => {
  let options!: Options
  const updateSW = vi.fn().mockResolvedValue(undefined)
  const register = vi.fn((o: Options) => {
    options = o
    return updateSW
  })
  let clock = 1_000_000
  registerAppUpdates(register, () => clock)
  return { options: () => options, updateSW, advance: (ms: number) => (clock += ms) }
}

beforeEach(() => {
  useAppUpdateStore.setState({ ready: false, apply: null })
  vi.useFakeTimers()
})
afterEach(() => vi.useRealTimers())

describe('keeping the installed app current (2026-12-17)', () => {
  it('a new version found right after launch is applied at once', () => {
    const { options, updateSW, advance } = setup()
    advance(FRESH_START_MS - 1)
    options().onNeedRefresh!()
    expect(updateSW).toHaveBeenCalledWith(true)
    expect(useAppUpdateStore.getState().ready).toBe(false)
  })

  it('later, it waits for a safe moment instead of reloading under the user', () => {
    const { options, updateSW, advance } = setup()
    advance(FRESH_START_MS + 1)
    options().onNeedRefresh!()
    expect(updateSW).not.toHaveBeenCalled()
    expect(useAppUpdateStore.getState().ready).toBe(true)
    useAppUpdateStore.getState().apply!()
    expect(updateSW).toHaveBeenCalledWith(true)
  })

  it('asks for a new version on every return to the foreground and every 30 minutes, only online', () => {
    const { options } = setup()
    const update = vi.fn().mockResolvedValue(undefined)
    options().onRegisteredSW!('/sw.js', { update } as unknown as ServiceWorkerRegistration)

    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    expect(update).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(CHECK_EVERY_MS)
    expect(update).toHaveBeenCalledTimes(2)

    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    vi.advanceTimersByTime(CHECK_EVERY_MS)
    expect(update).toHaveBeenCalledTimes(2)
    online.mockRestore()
  })

  it('does nothing without a service worker registration', () => {
    const { options } = setup()
    expect(() => options().onRegisteredSW!('/sw.js', undefined)).not.toThrow()
  })
})
