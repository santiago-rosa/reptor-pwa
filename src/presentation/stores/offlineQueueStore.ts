import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'
import { idbStorage } from './idbStorage'

export interface OfflineQueueState {
  pendingSessions: WorkoutSession[]
  enqueue: (session: WorkoutSession) => void
  remove: (sessionId: string) => void
  clear: () => void
}

export const createOfflineQueueStore = (customStorage = idbStorage) =>
  create<OfflineQueueState>()(
    persist(
      (set) => ({
        pendingSessions: [],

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
          set({ pendingSessions: [] })
        },
      }),
      {
        name: 'offline-workout-queue',
        storage: createJSONStorage(() => customStorage),
        partialize: (state) => ({ pendingSessions: state.pendingSessions } as OfflineQueueState),
      }
    )
  )

export const useOfflineQueueStore = createOfflineQueueStore()
