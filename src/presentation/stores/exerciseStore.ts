import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { Exercise } from '@/domain/entities/Exercise'
import { GetAllExercises } from '@/domain/usecases/GetAllExercises'
import { CreateExercise, type CreateExerciseInput } from '@/domain/usecases/CreateExercise'
import { SupabaseExerciseRepository } from '@/infrastructure/supabase/repositories/SupabaseExerciseRepository'
import { supabase } from '@/infrastructure/supabase/client'
import { idbStorage } from './idbStorage'
import { isStale, singleFlight, whenHydrated } from './freshness'

/**
 * The catalog barely changes, but custom exercises do (a client's new exercise should reach their
 * coach's picker), so the picker refreshes a cache older than this.
 */
export const EXERCISES_STALE_AFTER_MS = 10 * 60 * 1000

/**
 * The catalog plus the custom exercises this user can read (P23.1). User-scoped since P23.2:
 * cleared by resetUserStores().
 */
export interface ExerciseState {
  exercises: Exercise[]
  loading: boolean
  error: string | null
  hasFetched: boolean
  lastFetchedAt: number | null
  _hasHydrated: boolean
  setHasHydrated: (hydrated: boolean) => void
  fetchExercises: (force?: boolean) => Promise<void>
  /** Refetch only if the cache is older than maxAgeMs; quiet when cached */
  revalidate: (maxAgeMs?: number) => Promise<void>
  /** Creates a custom exercise (online only) and adds it to the cache */
  createExercise: (input: CreateExerciseInput) => Promise<Exercise>
  reset: () => void
}

export interface ExerciseStoreUseCases {
  getAllExercises: GetAllExercises
  createExercise: CreateExercise
}

const byName = (a: Exercise, b: Exercise) => a.name.localeCompare(b.name)

export const createExerciseStore = (usecases: ExerciseStoreUseCases, customStorage = idbStorage) =>
  create<ExerciseState>()(
    persist(
      (set, get, api) => {
        const load = singleFlight(async () => {
          await whenHydrated(api)
          set({ loading: true, error: null })
          try {
            const exercises = await usecases.getAllExercises.execute()
            set({ exercises, loading: false, error: null, hasFetched: true, lastFetchedAt: Date.now() })
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Failed to fetch exercises'
            // Keep the cached list intact when offline
            set((state) => ({
              error: state.exercises.length > 0 ? null : message,
              loading: false,
            }))
          }
        })

        return {
          exercises: [],
          loading: false,
          error: null,
          hasFetched: false,
          lastFetchedAt: null,
          _hasHydrated: false,

          setHasHydrated: (hydrated) => set({ _hasHydrated: hydrated }),

          fetchExercises: async (force = false) => {
            if (!force && get().hasFetched && get().exercises.length > 0) return
            await load()
          },

          revalidate: async (maxAgeMs = EXERCISES_STALE_AFTER_MS) => {
            await whenHydrated(api)
            if (get().exercises.length > 0 && !isStale(get().lastFetchedAt, maxAgeMs)) return
            await load()
          },

          createExercise: async (input) => {
            const exercise = await usecases.createExercise.execute(input)
            set((state) => ({ exercises: [...state.exercises, exercise].sort(byName) }))
            return exercise
          },

          reset: () => set({ exercises: [], loading: false, error: null, hasFetched: false, lastFetchedAt: null }),
        }
      },
      {
        name: 'exercises-cache',
        storage: createJSONStorage(() => customStorage),
        partialize: (state) => ({ exercises: state.exercises, lastFetchedAt: state.lastFetchedAt } as ExerciseState),
        // The initial state carries the action, so this also runs when reading the cache failed
        onRehydrateStorage: (initial) => () => initial.setHasHydrated(true),
      }
    )
  )

const repository = new SupabaseExerciseRepository(supabase)

export const useExerciseStore = createExerciseStore({
  getAllExercises: new GetAllExercises(repository),
  createExercise: new CreateExercise(repository),
})
