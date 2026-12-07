import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { Plan } from '@/domain/entities/Plan'
import { GetAllPlans } from '@/domain/usecases/GetAllPlans'
import { CreatePlan } from '@/domain/usecases/CreatePlan'
import { UpdatePlan } from '@/domain/usecases/UpdatePlan'
import { DeletePlan } from '@/domain/usecases/DeletePlan'
import { SupabasePlanRepository } from '@/infrastructure/supabase/repositories/SupabasePlanRepository'
import { supabase } from '@/infrastructure/supabase/client'
import { useRoutineStore } from './routineStore'
import { idbStorage } from './idbStorage'
import { STALE_AFTER_MS, isStale, singleFlight, whenHydrated } from './freshness'

export interface PlanState {
  plans: Plan[]
  loading: boolean
  error: string | null
  hasFetched: boolean
  /** When the list last came from the server (persisted with the cache) */
  lastFetchedAt: number | null
  /** The IndexedDB cache has loaded (or failed to) */
  _hasHydrated: boolean
  setHasHydrated: (hydrated: boolean) => void
  fetchPlans: (force?: boolean) => Promise<void>
  /** Refetch only if the cache is older than maxAgeMs (default STALE_AFTER_MS); quiet when cached */
  revalidate: (maxAgeMs?: number) => Promise<void>
  createPlan: (name: string, userId?: string | null) => Promise<Plan>
  renamePlan: (id: string, name: string) => Promise<Plan>
  deletePlan: (id: string) => Promise<void>
}

export interface PlanStoreUseCases {
  getAllPlans: GetAllPlans
  createPlan: CreatePlan
  updatePlan: UpdatePlan
  deletePlan: DeletePlan
  onPlanDeleted?: () => void | Promise<void>
}

export const createPlanStore = (
  usecases: PlanStoreUseCases,
  customStorage = idbStorage
) =>
  create<PlanState>()(
    persist(
      (set, get, api) => {
        const load = singleFlight(async () => {
          await whenHydrated(api)
          set({ loading: true, error: null })
          try {
            const plans = await usecases.getAllPlans.execute()
            set({ plans, loading: false, error: null, hasFetched: true, lastFetchedAt: Date.now() })
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Failed to fetch plans'
            // Keep the cached list intact when offline
            set((state) => ({
              error: state.plans.length > 0 ? null : message,
              loading: false,
            }))
          }
        })

        return {
        plans: [],
        loading: false,
        error: null,
        hasFetched: false,
        lastFetchedAt: null,
        _hasHydrated: false,

        setHasHydrated: (hydrated) => set({ _hasHydrated: hydrated }),

        fetchPlans: async (force = false) => {
          if (!force && get().hasFetched && get().plans.length > 0) return
          await load()
        },

        revalidate: async (maxAgeMs = STALE_AFTER_MS) => {
          await whenHydrated(api)
          if (!isStale(get().lastFetchedAt, maxAgeMs)) return
          await load()
        },

    createPlan: async (name: string, userId?: string | null) => {
      set({ loading: true, error: null })
      try {
        const newPlan = await usecases.createPlan.execute({ name, userId })
        set((state) => ({
          plans: [...state.plans, newPlan],
          loading: false,
          error: null,
        }))
        return newPlan
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to create plan'
        set({ error: message, loading: false })
        throw err
      }
    },

    renamePlan: async (id: string, name: string) => {
      set({ loading: true, error: null })
      try {
        const updated = await usecases.updatePlan.execute({ id, name })
        set((state) => ({
          plans: state.plans.map((p) => (p.id === id ? updated : p)),
          loading: false,
          error: null,
        }))
        return updated
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to rename plan'
        set({ error: message, loading: false })
        throw err
      }
    },

    deletePlan: async (id: string) => {
      set({ loading: true, error: null })
      try {
        await usecases.deletePlan.execute(id)
        set((state) => ({
          plans: state.plans.filter((p) => p.id !== id),
          loading: false,
          error: null,
        }))

        // Cross-store coordination: refresh routines to detach from deleted plan
        if (usecases.onPlanDeleted) {
          await usecases.onPlanDeleted()
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to delete plan'
        set({ error: message, loading: false })
        throw err
      }
    },
        }
      },
      {
        name: 'plans-cache',
        storage: createJSONStorage(() => customStorage),
        partialize: (state) => ({ plans: state.plans, lastFetchedAt: state.lastFetchedAt } as PlanState),
        // The initial state carries the action, so this also runs when reading the cache failed
        onRehydrateStorage: (initial) => () => initial.setHasHydrated(true),
      }
    )
  )

const repo = new SupabasePlanRepository(supabase)
export const usePlanStore = createPlanStore({
  getAllPlans: new GetAllPlans(repo),
  createPlan: new CreatePlan(repo),
  updatePlan: new UpdatePlan(repo),
  deletePlan: new DeletePlan(repo),
  onPlanDeleted: () => useRoutineStore.getState().fetchRoutines(true),
})
