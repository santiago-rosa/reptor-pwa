import { create } from 'zustand'
import type { Plan } from '@/domain/entities/Plan'
import type { Routine } from '@/domain/entities/Routine'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'
import { GetAllPlans } from '@/domain/usecases/GetAllPlans'
import { GetAllRoutines } from '@/domain/usecases/GetAllRoutines'
import { GetWorkoutHistory } from '@/domain/usecases/GetWorkoutHistory'
import { SupabasePlanRepository } from '@/infrastructure/supabase/repositories/SupabasePlanRepository'
import { SupabaseRoutineRepository } from '@/infrastructure/supabase/repositories/SupabaseRoutineRepository'
import { SupabaseWorkoutSessionRepository } from '@/infrastructure/supabase/repositories/SupabaseWorkoutSessionRepository'
import { supabase } from '@/infrastructure/supabase/client'

/**
 * Trainer side: one client's plans, routines and workout history.
 * Online-only and never persisted — a trainer's view of someone else's data
 * should not linger on the device. Access is enforced by RLS (active link only).
 */
export interface ClientDetailState {
  clientId: string | null
  plans: Plan[]
  routines: Routine[]
  /** Newest first */
  sessions: WorkoutSession[]
  loading: boolean
  error: string | null
  loadClient: (clientId: string) => Promise<void>
  reset: () => void
}

export interface ClientDetailUseCases {
  getAllPlans: GetAllPlans
  getAllRoutines: GetAllRoutines
  getWorkoutHistory: GetWorkoutHistory
}

const initialState = {
  clientId: null,
  plans: [],
  routines: [],
  sessions: [],
  loading: false,
  error: null,
}

const byStartedDesc = (a: WorkoutSession, b: WorkoutSession) =>
  new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()

export const createClientDetailStore = (usecases: ClientDetailUseCases) =>
  create<ClientDetailState>()((set, get) => ({
    ...initialState,

    loadClient: async (clientId) => {
      // Switching clients: never show the previous client's data
      if (get().clientId !== clientId) set({ ...initialState, clientId })
      set({ loading: true, error: null })
      try {
        const [plans, routines, sessions] = await Promise.all([
          usecases.getAllPlans.execute(clientId),
          usecases.getAllRoutines.execute(clientId),
          usecases.getWorkoutHistory.execute(clientId),
        ])
        if (get().clientId !== clientId) return // a newer load won
        set({ plans, routines, sessions: [...sessions].sort(byStartedDesc), loading: false })
      } catch (err) {
        if (get().clientId !== clientId) return
        set({ loading: false, error: err instanceof Error ? err.message : "Failed to load client's data" })
      }
    },

    reset: () => set({ ...initialState }),
  }))

export const useClientDetailStore = createClientDetailStore({
  getAllPlans: new GetAllPlans(new SupabasePlanRepository(supabase)),
  getAllRoutines: new GetAllRoutines(new SupabaseRoutineRepository(supabase)),
  getWorkoutHistory: new GetWorkoutHistory(new SupabaseWorkoutSessionRepository(supabase)),
})
