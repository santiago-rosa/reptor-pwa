import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { StateStorage } from 'zustand/middleware'
import { createOfflineQueueStore } from '../offlineQueueStore'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'

const createMemoryStorage = (): StateStorage => {
  const map = new Map<string, string>()
  return {
    getItem: (name) => map.get(name) ?? null,
    setItem: (name, value) => { map.set(name, value) },
    removeItem: (name) => { map.delete(name) },
  }
}

describe('offlineQueueStore', () => {
  const sampleSession = (id: string, title = 'Push Day'): WorkoutSession => ({
    id,
    title,
    startedAt: '2026-11-28T10:00:00Z',
    finishedAt: '2026-11-28T10:45:00Z',
    exercises: [],
  })

  let storage: StateStorage
  let store: ReturnType<typeof createOfflineQueueStore>

  beforeEach(() => {
    storage = createMemoryStorage()
    store = createOfflineQueueStore(storage)
  })

  it('enqueues, deduplicates by id, removes, and clears pending sessions', () => {
    const s1 = sampleSession('s-1', 'Push')
    const s2 = sampleSession('s-2', 'Pull')

    store.getState().enqueue(s1)
    store.getState().enqueue(s2)
    expect(store.getState().pendingSessions).toHaveLength(2)

    // Deduplicate on same ID (updates entry)
    store.getState().enqueue({ ...s1, title: 'Push Updated' })
    expect(store.getState().pendingSessions).toHaveLength(2)
    expect(store.getState().pendingSessions[0]?.title).toBe('Push Updated')

    // Remove by ID
    store.getState().remove('s-1')
    expect(store.getState().pendingSessions).toHaveLength(1)
    expect(store.getState().pendingSessions[0]?.id).toBe('s-2')

    // Clear all
    store.getState().clear()
    expect(store.getState().pendingSessions).toEqual([])
  })

  it('persists and rehydrates pending sessions from storage and sets _hasHydrated', async () => {
    store.getState().enqueue(sampleSession('s-1', 'Leg Day'))
    await new Promise((r) => setTimeout(r, 10))

    const rehydrated = createOfflineQueueStore(storage)
    await vi.waitFor(() => {
      expect(rehydrated.getState()._hasHydrated).toBe(true)
      expect(rehydrated.getState().pendingSessions).toHaveLength(1)
    })
    expect(rehydrated.getState().pendingSessions[0]?.title).toBe('Leg Day')
  })

  it('syncPending flushes queued sessions sequentially, removes each, and refreshes history', async () => {
    const callOrder: string[] = []
    const saveSession = vi.fn(async (s: WorkoutSession) => {
      callOrder.push(s.id)
      return s
    })
    const onSynced = vi.fn()

    const syncStore = createOfflineQueueStore(storage, saveSession, onSynced)
    syncStore.getState().enqueue(sampleSession('s-1'))
    syncStore.getState().enqueue(sampleSession('s-2'))

    const syncedCount = await syncStore.getState().syncPending()

    expect(syncedCount).toBe(2)
    expect(callOrder).toEqual(['s-1', 's-2'])
    expect(syncStore.getState().pendingSessions).toEqual([])
    expect(syncStore.getState().isSyncing).toBe(false)
    expect(syncStore.getState().syncError).toBeNull()
    expect(onSynced).toHaveBeenCalledTimes(1)
  })

  it('syncPending removes confirmed items and keeps failed/remaining items for retry', async () => {
    let failSecond = true
    const saveSession = vi.fn(async (s: WorkoutSession) => {
      if (s.id === 's-2' && failSecond) {
        throw new Error('Network timeout')
      }
      return s
    })
    const onSynced = vi.fn()

    const syncStore = createOfflineQueueStore(storage, saveSession, onSynced)
    syncStore.getState().enqueue(sampleSession('s-1'))
    syncStore.getState().enqueue(sampleSession('s-2'))
    syncStore.getState().enqueue(sampleSession('s-3'))

    const firstAttempt = await syncStore.getState().syncPending()
    expect(firstAttempt).toBe(1)
    expect(syncStore.getState().pendingSessions.map((s) => s.id)).toEqual(['s-2', 's-3'])
    expect(syncStore.getState().syncError).toBe('Network timeout')
    expect(syncStore.getState().isSyncing).toBe(false)
    expect(onSynced).toHaveBeenCalledTimes(1)

    // Retry once network recovers
    failSecond = false
    const secondAttempt = await syncStore.getState().syncPending()
    expect(secondAttempt).toBe(2)
    expect(syncStore.getState().pendingSessions).toEqual([])
    expect(syncStore.getState().syncError).toBeNull()
    expect(onSynced).toHaveBeenCalledTimes(2)
    // s-1 was already removed, so it was only saved once
    expect(saveSession).toHaveBeenCalledTimes(4) // s-1, s-2 (fail), s-2 (ok), s-3
  })

  it('syncPending skips when offline or already syncing', async () => {
    const saveSession = vi.fn(async (s: WorkoutSession) => s)
    const syncStore = createOfflineQueueStore(storage, saveSession, vi.fn())
    syncStore.getState().enqueue(sampleSession('s-1'))

    const onLineSpy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    try {
      const offlineCount = await syncStore.getState().syncPending()
      expect(offlineCount).toBe(0)
      expect(saveSession).not.toHaveBeenCalled()
    } finally {
      onLineSpy.mockRestore()
    }

    syncStore.setState({ isSyncing: true })
    const concurrentCount = await syncStore.getState().syncPending()
    expect(concurrentCount).toBe(0)
    expect(saveSession).not.toHaveBeenCalled()
  })
})
