import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useBackgroundRefresh } from '../useBackgroundRefresh'
import { useAuthStore } from '../../stores/authStore'
import { useRoutineStore } from '../../stores/routineStore'
import { usePlanStore } from '../../stores/planStore'
import { useWorkoutHistoryStore } from '../../stores/workoutHistoryStore'
import { FOCUS_REFRESH_AFTER_MS } from '../../stores/freshness'

describe('useBackgroundRefresh (P22.2)', () => {
  const routines = vi.fn().mockResolvedValue(undefined)
  const plans = vi.fn().mockResolvedValue(undefined)
  const history = vi.fn().mockResolvedValue(undefined)

  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({ user: { id: 'u-1' } })
    useRoutineStore.setState({ revalidate: routines, lastFetchedAt: 1 })
    usePlanStore.setState({ revalidate: plans, lastFetchedAt: 1 })
    useWorkoutHistoryStore.setState({ revalidate: history, lastFetchedAt: 1 })
  })

  afterEach(() => vi.restoreAllMocks())

  const setVisibility = (state: DocumentVisibilityState) => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state)
    document.dispatchEvent(new Event('visibilitychange'))
  }

  it('refreshes loaded lists when the app comes back to the foreground', () => {
    renderHook(() => useBackgroundRefresh())
    setVisibility('hidden')
    expect(routines).not.toHaveBeenCalled()
    setVisibility('visible')
    expect(routines).toHaveBeenCalledWith(FOCUS_REFRESH_AFTER_MS)
    expect(plans).toHaveBeenCalledWith(FOCUS_REFRESH_AFTER_MS)
    expect(history).toHaveBeenCalledWith(FOCUS_REFRESH_AFTER_MS)
  })

  it('refreshes on window focus and when the connection returns', () => {
    renderHook(() => useBackgroundRefresh())
    window.dispatchEvent(new Event('focus'))
    window.dispatchEvent(new Event('online'))
    expect(plans).toHaveBeenCalledTimes(2)
  })

  it('leaves never-opened lists to their pages', () => {
    useWorkoutHistoryStore.setState({ lastFetchedAt: null })
    renderHook(() => useBackgroundRefresh())
    window.dispatchEvent(new Event('focus'))
    expect(routines).toHaveBeenCalled()
    expect(history).not.toHaveBeenCalled()
  })

  it('does nothing signed out or offline', () => {
    renderHook(() => useBackgroundRefresh())
    useAuthStore.setState({ user: null })
    window.dispatchEvent(new Event('focus'))
    expect(routines).not.toHaveBeenCalled()

    useAuthStore.setState({ user: { id: 'u-1' } })
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    window.dispatchEvent(new Event('focus'))
    expect(routines).not.toHaveBeenCalled()
  })

  it('stops listening on unmount', () => {
    const { unmount } = renderHook(() => useBackgroundRefresh())
    unmount()
    window.dispatchEvent(new Event('focus'))
    expect(routines).not.toHaveBeenCalled()
  })
})
