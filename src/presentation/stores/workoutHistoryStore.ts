import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'
import { GetWorkoutHistory } from '@/domain/usecases/GetWorkoutHistory'
import { GetWorkoutSession } from '@/domain/usecases/GetWorkoutSession'
import { EditFinishedSession } from '@/domain/usecases/EditFinishedSession'
import { DeleteWorkoutSession } from '@/domain/usecases/DeleteWorkoutSession'
import { SupabaseWorkoutSessionRepository } from '@/infrastructure/supabase/repositories/SupabaseWorkoutSessionRepository'
import { supabase } from '@/infrastructure/supabase/client'
import { idbStorage } from './idbStorage'
import { STALE_AFTER_MS, isStale, singleFlight, whenHydrated } from './freshness'

export interface WorkoutHistoryState {
  sessions: WorkoutSession[]
  selectedSession: WorkoutSession | null
  loading: boolean
  error: string | null
  hasFetched: boolean
  /** When the list last came from the server (persisted with the cache) */
  lastFetchedAt: number | null
  /** The IndexedDB cache has loaded (or failed to) */
  _hasHydrated: boolean
  setHasHydrated: (hydrated: boolean) => void
  fetchSessions: (force?: boolean) => Promise<void>
  /** Refetch only if the cache is older than maxAgeMs (default STALE_AFTER_MS); quiet when cached */
  revalidate: (maxAgeMs?: number) => Promise<void>
  /** Put a session the user just saved into the list, newest first */
  upsertSession: (session: WorkoutSession) => void
  fetchSessionById: (id: string) => Promise<WorkoutSession | null>
  clearSelectedSession: () => void
  /** The athlete saves corrections to a finished workout (P24.5): all or nothing, then cached */
  editSession: (session: WorkoutSession) => Promise<WorkoutSession>
  /** Deletes a synced workout on the server, then drops it from the cache (P29.4). Errors reach the caller */
  deleteSession: (id: string) => Promise<void>
  /** Drops a workout from the cache only (one that never reached the server) */
  forgetSession: (id: string) => void
}

export interface WorkoutHistoryStoreUseCases {
  getWorkoutHistory: GetWorkoutHistory
  getWorkoutSession: GetWorkoutSession
  editFinishedSession: EditFinishedSession
  deleteWorkoutSession: DeleteWorkoutSession
}

const newestFirst = (sessions: WorkoutSession[]) =>
  [...sessions].sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())

export const createWorkoutHistoryStore = (
  usecases: WorkoutHistoryStoreUseCases,
  customStorage = idbStorage
) =>
  create<WorkoutHistoryState>()(
    persist(
      (set, get, api) => {
        const load = singleFlight(async () => {
          await whenHydrated(api)
          set({ loading: true, error: null })
          try {
            const sessions = await usecases.getWorkoutHistory.execute()
            set({ sessions: newestFirst(sessions), loading: false, error: null, hasFetched: true, lastFetchedAt: Date.now() })
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Failed to fetch workout history'
            set((state) => ({
              error: state.sessions.length > 0 ? null : message,
              loading: false,
            }))
          }
        })

        return {
        sessions: [],
        selectedSession: null,
        loading: false,
        error: null,
        hasFetched: false,
        lastFetchedAt: null,
        _hasHydrated: false,

        setHasHydrated: (hydrated) => set({ _hasHydrated: hydrated }),

        fetchSessions: async (force = false) => {
          if (!force && get().hasFetched && get().sessions.length > 0) return
          await load()
        },

        revalidate: async (maxAgeMs = STALE_AFTER_MS) => {
          await whenHydrated(api)
          if (!isStale(get().lastFetchedAt, maxAgeMs)) return
          await load()
        },

        upsertSession: (session) =>
          set((state) => ({
            sessions: newestFirst([session, ...state.sessions.filter((s) => s.id !== session.id)]),
          })),

        fetchSessionById: async (id: string) => {
          // If already cached in sessions and has exercises, we can set as initial selectedSession
          const existing = get().sessions.find((s) => s.id === id)
          if (existing) {
            set({ selectedSession: existing })
          }

          set({ loading: true, error: null })
          try {
            const session = await usecases.getWorkoutSession.execute(id)
            set({ selectedSession: session, loading: false, error: null })
            return session
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Failed to fetch workout session'
            set({
              error: existing ? null : message,
              loading: false,
            })
            return existing ?? null
          }
        },

        clearSelectedSession: () => set({ selectedSession: null }),

        editSession: async (session) => {
          // Errors (validation, offline, refused) reach the edit form; the cache stays as it was
          const saved = await usecases.editFinishedSession.execute(session)
          set((state) => ({
            sessions: newestFirst([saved, ...state.sessions.filter((s) => s.id !== saved.id)]),
            selectedSession: state.selectedSession?.id === saved.id ? saved : state.selectedSession,
          }))
          return saved
        },

        deleteSession: async (id) => {
          await usecases.deleteWorkoutSession.execute(id)
          get().forgetSession(id)
        },

        forgetSession: (id) =>
          set((state) => ({
            sessions: state.sessions.filter((s) => s.id !== id),
            selectedSession: state.selectedSession?.id === id ? null : state.selectedSession,
          })),
        }
      },
      {
        name: 'workout-history-cache',
        storage: createJSONStorage(() => customStorage),
        partialize: (state) => ({ sessions: state.sessions, lastFetchedAt: state.lastFetchedAt } as WorkoutHistoryState),
        // The initial state carries the action, so this also runs when reading the cache failed
        onRehydrateStorage: (initial) => () => initial.setHasHydrated(true),
      }
    )
  )

const defaultRepo = new SupabaseWorkoutSessionRepository(supabase)
export const useWorkoutHistoryStore = createWorkoutHistoryStore({
  getWorkoutHistory: new GetWorkoutHistory(defaultRepo),
  getWorkoutSession: new GetWorkoutSession(defaultRepo),
  editFinishedSession: new EditFinishedSession(defaultRepo),
  deleteWorkoutSession: new DeleteWorkoutSession(defaultRepo),
})
