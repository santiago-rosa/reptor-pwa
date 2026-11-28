import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'
import { SupabaseWorkoutSessionRepository } from '@/infrastructure/supabase/repositories/SupabaseWorkoutSessionRepository'
import { supabase } from '@/infrastructure/supabase/client'
import { idbStorage } from './idbStorage'
import { useWorkoutHistoryStore } from './workoutHistoryStore'

export interface OfflineQueueState {
  pendingSessions: WorkoutSession[]
  isSyncing: boolean
  syncError: string | null
  _hasHydrated: boolean
  setHasHydrated: (hydrated: boolean) => void
  enqueue: (session: WorkoutSession) => void
  remove: (sessionId: string) => void
  clear: () => void
  syncPending: () => Promise<number>
}

export type SaveSessionFn = (session: WorkoutSession) => Promise<WorkoutSession>
export type OnSyncedFn = () => Promise<void> | void

const defaultRepo = new SupabaseWorkoutSessionRepository(supabase)

export const createOfflineQueueStore = (
  customStorage = idbStorage,
  saveSession: SaveSessionFn = (session) => defaultRepo.save(session),
  onSynced: OnSyncedFn = () => useWorkoutHistoryStore.getState().fetchSessions(true)
) =>
  create<OfflineQueueState>()(
    persist(
      (set, get) => ({
        pendingSessions: [],
        isSyncing: false,
        syncError: null,
        _hasHydrated: false,

        setHasHydrated: (hydrated: boolean) => {
          set({ _hasHydrated: hydrated })
        },

        enqueue: (session: WorkoutSession) => {
          set((state) => {
            const exists = state.pendingSessions.some((s) => s.id === session.id)
            const next = exists
              ? state.pendingSessions.map((s) => (s.id === session.id ? session : s))
              : [...state.pendingSessions, session]
            return { pendingSessions: next }
          })
        },

        remove: (sessionId: string) => {
          set((state) => ({
            pendingSessions: state.pendingSessions.filter((s) => s.id !== sessionId),
          }))
        },

        clear: () => {
          set({ pendingSessions: [], syncError: null })
        },

        syncPending: async () => {
          if (get().isSyncing) return 0
          if (typeof navigator !== 'undefined' && navigator.onLine === false) return 0

          const queue = get().pendingSessions
          if (queue.length === 0) return 0

          set({ isSyncing: true, syncError: null })
          let syncedCount = 0

          for (const session of queue) {
            try {
              await saveSession(session)
              get().remove(session.id)
              syncedCount += 1
            } catch (err) {
              const message = err instanceof Error ? err.message : 'Failed to sync workout'
              set({ isSyncing: false, syncError: message })
              if (syncedCount > 0) {
                await onSynced()
              }
              return syncedCount
            }
          }

          set({ isSyncing: false, syncError: null })
          if (syncedCount > 0) {
            await onSynced()
          }
          return syncedCount
        },
      }),
      {
        name: 'offline-workout-queue',
        storage: createJSONStorage(() => customStorage),
        partialize: (state) => ({ pendingSessions: state.pendingSessions } as OfflineQueueState),
        onRehydrateStorage: () => (state) => {
          state?.setHasHydrated(true)
        },
      }
    )
  )

export const useOfflineQueueStore = createOfflineQueueStore()
