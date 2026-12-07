import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { Routine } from '@/domain/entities/Routine'
import type { CreateRoutineInput, UpdateRoutineInput } from '@/domain/repositories/IRoutineRepository'
import { GetAllRoutines } from '@/domain/usecases/GetAllRoutines'
import { CreateRoutine } from '@/domain/usecases/CreateRoutine'
import { UpdateRoutine } from '@/domain/usecases/UpdateRoutine'
import { DeleteRoutine } from '@/domain/usecases/DeleteRoutine'
import { AssignRoutineToPlan } from '@/domain/usecases/AssignRoutineToPlan'
import { SupabaseRoutineRepository } from '@/infrastructure/supabase/repositories/SupabaseRoutineRepository'
import { supabase } from '@/infrastructure/supabase/client'
import { idbStorage } from './idbStorage'
import { STALE_AFTER_MS, isStale, singleFlight, whenHydrated } from './freshness'

export interface RoutineState {
  routines: Routine[]
  loading: boolean
  error: string | null
  hasFetched: boolean
  /** When the list last came from the server (persisted with the cache) */
  lastFetchedAt: number | null
  /** The IndexedDB cache has loaded (or failed to) */
  _hasHydrated: boolean
  setHasHydrated: (hydrated: boolean) => void
  fetchRoutines: (force?: boolean) => Promise<void>
  /** Refetch only if the cache is older than maxAgeMs (default STALE_AFTER_MS); quiet when cached */
  revalidate: (maxAgeMs?: number) => Promise<void>
  createRoutine: (input: CreateRoutineInput) => Promise<Routine>
  updateRoutine: (input: UpdateRoutineInput) => Promise<Routine>
  deleteRoutine: (id: string) => Promise<void>
  assignRoutineToPlan: (routineId: string, planId: string) => Promise<void>
  removeFromPlan: (routineId: string) => Promise<void>
}

export interface RoutineStoreUseCases {
  getAllRoutines: GetAllRoutines
  createRoutine: CreateRoutine
  updateRoutine: UpdateRoutine
  deleteRoutine: DeleteRoutine
  assignRoutineToPlan: AssignRoutineToPlan
}

export const createRoutineStore = (
  usecases: RoutineStoreUseCases,
  customStorage = idbStorage
) =>
  create<RoutineState>()(
    persist(
      (set, get, api) => {
        const load = singleFlight(async () => {
          await whenHydrated(api)
          set({ loading: true, error: null })
          try {
            const routines = await usecases.getAllRoutines.execute()
            set({ routines, loading: false, error: null, hasFetched: true, lastFetchedAt: Date.now() })
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Failed to fetch routines'
            // Keep the cached list intact when offline
            set((state) => ({
              error: state.routines.length > 0 ? null : message,
              loading: false,
            }))
          }
        })

        return {
        routines: [],
        loading: false,
        error: null,
        hasFetched: false,
        lastFetchedAt: null,
        _hasHydrated: false,

        setHasHydrated: (hydrated) => set({ _hasHydrated: hydrated }),

        fetchRoutines: async (force = false) => {
          if (!force && get().hasFetched && get().routines.length > 0) return
          await load()
        },

        revalidate: async (maxAgeMs = STALE_AFTER_MS) => {
          await whenHydrated(api)
          if (!isStale(get().lastFetchedAt, maxAgeMs)) return
          await load()
        },

    createRoutine: async (input: CreateRoutineInput) => {
      set({ loading: true, error: null })
      try {
        const newRoutine = await usecases.createRoutine.execute(input)
        set((state) => ({
          routines: [newRoutine, ...state.routines],
          loading: false,
          error: null,
        }))
        return newRoutine
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to create routine'
        set({ error: message, loading: false })
        throw err
      }
    },

    updateRoutine: async (input: UpdateRoutineInput) => {
      set({ loading: true, error: null })
      try {
        const updated = await usecases.updateRoutine.execute(input)
        set((state) => ({
          routines: state.routines.map((r) => (r.id === updated.id ? updated : r)),
          loading: false,
          error: null,
        }))
        return updated
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to update routine'
        set({ error: message, loading: false })
        throw err
      }
    },

    deleteRoutine: async (id: string) => {
      set({ loading: true, error: null })
      try {
        await usecases.deleteRoutine.execute(id)
        set((state) => ({
          routines: state.routines.filter((r) => r.id !== id),
          loading: false,
          error: null,
        }))
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to delete routine'
        set({ error: message, loading: false })
        throw err
      }
    },

    assignRoutineToPlan: async (routineId: string, planId: string) => {
      set({ loading: true, error: null })
      try {
        await usecases.assignRoutineToPlan.execute(routineId, planId)
        set((state) => ({
          routines: state.routines.map((r) => (r.id === routineId ? { ...r, planId } : r)),
          loading: false,
          error: null,
        }))
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to assign routine to plan'
        set({ error: message, loading: false })
        throw err
      }
    },

    removeFromPlan: async (routineId: string) => {
      set({ loading: true, error: null })
      try {
        await usecases.assignRoutineToPlan.execute(routineId, null)
        set((state) => ({
          routines: state.routines.map((r) => (r.id === routineId ? { ...r, planId: null } : r)),
          loading: false,
          error: null,
        }))
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to remove routine from plan'
        set({ error: message, loading: false })
        throw err
      }
    },
        }
      },
      {
        name: 'routines-cache',
        storage: createJSONStorage(() => customStorage),
        partialize: (state) => ({ routines: state.routines, lastFetchedAt: state.lastFetchedAt } as RoutineState),
        // The initial state carries the action, so this also runs when reading the cache failed
        onRehydrateStorage: (initial) => () => initial.setHasHydrated(true),
      }
    )
  )

const repo = new SupabaseRoutineRepository(supabase)
export const useRoutineStore = createRoutineStore({
  getAllRoutines: new GetAllRoutines(repo),
  createRoutine: new CreateRoutine(repo),
  updateRoutine: new UpdateRoutine(repo),
  deleteRoutine: new DeleteRoutine(repo),
  assignRoutineToPlan: new AssignRoutineToPlan(repo),
})
