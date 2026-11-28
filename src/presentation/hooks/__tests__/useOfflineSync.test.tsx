import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useOfflineSync } from '../useOfflineSync'
import { useAuthStore } from '../../stores/authStore'
import { useOfflineQueueStore } from '../../stores/offlineQueueStore'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'

describe('useOfflineSync', () => {
  const sampleSession: WorkoutSession = {
    id: 'offline-1',
    title: 'Queued Push',
    startedAt: '2026-11-28T10:00:00Z',
    finishedAt: '2026-11-28T10:45:00Z',
    exercises: [],
  }

  let syncPendingSpy: ReturnType<typeof vi.fn<() => Promise<number>>>

  beforeEach(() => {
    vi.clearAllMocks()
    syncPendingSpy = vi.fn<() => Promise<number>>().mockResolvedValue(1)
    useAuthStore.setState({ user: { id: 'u-1' }, _hasHydrated: true })
    useOfflineQueueStore.setState({
      pendingSessions: [sampleSession],
      _hasHydrated: true,
      syncPending: syncPendingSpy,
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('syncs on startup when hydrated, authenticated, online, and queue is non-empty', () => {
    const onLineSpy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    renderHook(() => useOfflineSync())

    expect(syncPendingSpy).toHaveBeenCalledTimes(1)
    onLineSpy.mockRestore()
  })

  it('does not sync on startup when unauthenticated or offline', () => {
    useAuthStore.setState({ user: null })
    renderHook(() => useOfflineSync())
    expect(syncPendingSpy).not.toHaveBeenCalled()

    useAuthStore.setState({ user: { id: 'u-1' } })
    const onLineSpy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    renderHook(() => useOfflineSync())
    expect(syncPendingSpy).not.toHaveBeenCalled()
    onLineSpy.mockRestore()
  })

  it('syncs automatically when window online event fires while authenticated', () => {
    const onLineSpy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    renderHook(() => useOfflineSync())
    expect(syncPendingSpy).not.toHaveBeenCalled()

    onLineSpy.mockReturnValue(true)
    window.dispatchEvent(new Event('online'))

    expect(syncPendingSpy).toHaveBeenCalledTimes(1)
  })
})
