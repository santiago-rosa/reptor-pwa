import { create } from 'zustand'
import type { Plan } from '@/domain/entities/Plan'
import type { Routine } from '@/domain/entities/Routine'
import type { SessionReview, WorkoutSession } from '@/domain/entities/WorkoutSession'
import { GetAllPlans } from '@/domain/usecases/GetAllPlans'
import { GetAllRoutines } from '@/domain/usecases/GetAllRoutines'
import { GetWorkoutHistory } from '@/domain/usecases/GetWorkoutHistory'
import { GetWorkoutSession } from '@/domain/usecases/GetWorkoutSession'
import { ReviewClientSession } from '@/domain/usecases/ReviewClientSession'
import { CreatePlan } from '@/domain/usecases/CreatePlan'
import { UpdatePlan } from '@/domain/usecases/UpdatePlan'
import { DeletePlan } from '@/domain/usecases/DeletePlan'
import { CreateRoutine } from '@/domain/usecases/CreateRoutine'
import { UpdateRoutine } from '@/domain/usecases/UpdateRoutine'
import { DeleteRoutine } from '@/domain/usecases/DeleteRoutine'
import { AssignRoutineToPlan } from '@/domain/usecases/AssignRoutineToPlan'
import type { CreateRoutineInput, UpdateRoutineInput } from '@/domain/repositories/IRoutineRepository'
import { SupabasePlanRepository } from '@/infrastructure/supabase/repositories/SupabasePlanRepository'
import { SupabaseRoutineRepository } from '@/infrastructure/supabase/repositories/SupabaseRoutineRepository'
import { SupabaseWorkoutSessionRepository } from '@/infrastructure/supabase/repositories/SupabaseWorkoutSessionRepository'
import { supabase } from '@/infrastructure/supabase/client'

/** Routine fields a trainer edits; the owner is always the loaded client. */
export type ClientRoutineInput = Omit<CreateRoutineInput, 'userId'>
export type ClientRoutineUpdate = Omit<UpdateRoutineInput, 'targetUserId'>

/**
 * Trainer side: one client's plans, routines and workout history, plus writes to
 * that client's plans/routines. Every write targets the loaded `clientId`
 * (`created_by` is stamped server-side). Online-only and never persisted — a
 * trainer's view of someone else's data should not linger on the device.
 * Access is enforced by RLS: an active link reads everything; an archived link reads
 * history up to the unlink date plus the trainer's own plans (P18.4).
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
  /**
   * One of the client's sessions, read-only (P19.2). Served from the loaded history when it's
   * there, otherwise fetched (deep link or refresh). Null when RLS hides it, e.g. a session an
   * archived coach may not see. Doesn't change the store's state.
   */
  fetchSession: (clientId: string, sessionId: string) => Promise<WorkoutSession | null>
  /**
   * Leave feedback on / mark reviewed one of a client's finished workouts (P20.2). The loaded
   * history, if it holds that workout, is updated in place.
   */
  reviewSession: (sessionId: string, review: { feedback: string | null; reviewed: boolean }) => Promise<SessionReview>
  createPlan: (name: string) => Promise<Plan>
  renamePlan: (id: string, name: string) => Promise<Plan>
  deletePlan: (id: string) => Promise<void>
  createRoutine: (input: ClientRoutineInput) => Promise<Routine>
  updateRoutine: (input: ClientRoutineUpdate) => Promise<Routine>
  deleteRoutine: (id: string) => Promise<void>
  assignRoutineToPlan: (routineId: string, planId: string | null) => Promise<void>
  reset: () => void
}

export interface ClientDetailUseCases {
  getAllPlans: GetAllPlans
  getAllRoutines: GetAllRoutines
  getWorkoutHistory: GetWorkoutHistory
  getWorkoutSession: GetWorkoutSession
  reviewSession: ReviewClientSession
  createPlan: CreatePlan
  updatePlan: UpdatePlan
  deletePlan: DeletePlan
  createRoutine: CreateRoutine
  updateRoutine: UpdateRoutine
  deleteRoutine: DeleteRoutine
  assignRoutineToPlan: AssignRoutineToPlan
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
  create<ClientDetailState>()((set, get) => {
    const requireClient = (): string => {
      const clientId = get().clientId
      if (!clientId) throw new Error('No client selected')
      return clientId
    }
    /** Apply a write's result only if the trainer is still on the same client. */
    const ifStill = (clientId: string, update: (s: ClientDetailState) => Partial<ClientDetailState>) => {
      if (get().clientId === clientId) set(update)
    }

    return {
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

      fetchSession: async (clientId, sessionId) => {
        const { clientId: loaded, sessions } = get()
        const cached = loaded === clientId ? sessions.find((s) => s.id === sessionId) : undefined
        if (cached) return cached
        return usecases.getWorkoutSession.execute(sessionId, clientId)
      },

      reviewSession: async (sessionId, review) => {
        const result = await usecases.reviewSession.execute({ sessionId, ...review })
        set((s) => ({ sessions: s.sessions.map((x) => (x.id === sessionId ? { ...x, ...result } : x)) }))
        return result
      },

      createPlan: async (name) => {
        const clientId = requireClient()
        const plan = await usecases.createPlan.execute({ name, userId: clientId })
        ifStill(clientId, (s) => ({ plans: [...s.plans, plan] }))
        return plan
      },

      renamePlan: async (id, name) => {
        const clientId = requireClient()
        const plan = await usecases.updatePlan.execute({ id, name, targetUserId: clientId })
        ifStill(clientId, (s) => ({ plans: s.plans.map((p) => (p.id === id ? plan : p)) }))
        return plan
      },

      deletePlan: async (id) => {
        const clientId = requireClient()
        await usecases.deletePlan.execute(id, clientId)
        // The DB detaches the plan's routines (ON DELETE SET NULL); mirror that locally
        ifStill(clientId, (s) => ({
          plans: s.plans.filter((p) => p.id !== id),
          routines: s.routines.map((r) => (r.planId === id ? { ...r, planId: null } : r)),
        }))
      },

      createRoutine: async (input) => {
        const clientId = requireClient()
        const routine = await usecases.createRoutine.execute({ ...input, userId: clientId })
        ifStill(clientId, (s) => ({ routines: [routine, ...s.routines] }))
        return routine
      },

      updateRoutine: async (input) => {
        const clientId = requireClient()
        const routine = await usecases.updateRoutine.execute({ ...input, targetUserId: clientId })
        ifStill(clientId, (s) => ({ routines: s.routines.map((r) => (r.id === routine.id ? routine : r)) }))
        return routine
      },

      deleteRoutine: async (id) => {
        const clientId = requireClient()
        await usecases.deleteRoutine.execute(id, clientId)
        ifStill(clientId, (s) => ({ routines: s.routines.filter((r) => r.id !== id) }))
      },

      assignRoutineToPlan: async (routineId, planId) => {
        const clientId = requireClient()
        await usecases.assignRoutineToPlan.execute(routineId, planId, clientId)
        ifStill(clientId, (s) => ({ routines: s.routines.map((r) => (r.id === routineId ? { ...r, planId } : r)) }))
      },

      reset: () => set({ ...initialState }),
    }
  })

const planRepo = new SupabasePlanRepository(supabase)
const routineRepo = new SupabaseRoutineRepository(supabase)
const sessionRepo = new SupabaseWorkoutSessionRepository(supabase)
export const useClientDetailStore = createClientDetailStore({
  getAllPlans: new GetAllPlans(planRepo),
  getAllRoutines: new GetAllRoutines(routineRepo),
  getWorkoutHistory: new GetWorkoutHistory(sessionRepo),
  getWorkoutSession: new GetWorkoutSession(sessionRepo),
  reviewSession: new ReviewClientSession(sessionRepo),
  createPlan: new CreatePlan(planRepo),
  updatePlan: new UpdatePlan(planRepo),
  deletePlan: new DeletePlan(planRepo),
  createRoutine: new CreateRoutine(routineRepo),
  updateRoutine: new UpdateRoutine(routineRepo),
  deleteRoutine: new DeleteRoutine(routineRepo),
  assignRoutineToPlan: new AssignRoutineToPlan(routineRepo),
})
