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

  it('persists and rehydrates pending sessions from storage', async () => {
    store.getState().enqueue(sampleSession('s-1', 'Leg Day'))
    await new Promise((r) => setTimeout(r, 10))

    const rehydrated = createOfflineQueueStore(storage)
    await vi.waitFor(() => {
      expect(rehydrated.getState().pendingSessions).toHaveLength(1)
    })
    expect(rehydrated.getState().pendingSessions[0]?.title).toBe('Leg Day')
  })
})
