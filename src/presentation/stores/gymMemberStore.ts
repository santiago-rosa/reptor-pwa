import { create } from 'zustand'
import type { Plan } from '@/domain/entities/Plan'
import type { Routine } from '@/domain/entities/Routine'
import type { SessionReview, WorkoutSession } from '@/domain/entities/WorkoutSession'
import type { CreateRoutineInput, UpdateRoutineInput } from '@/domain/repositories/IRoutineRepository'
import { GetAllPlans } from '@/domain/usecases/GetAllPlans'
import { GetAllRoutines } from '@/domain/usecases/GetAllRoutines'
import { CreatePlan } from '@/domain/usecases/CreatePlan'
import { UpdatePlan } from '@/domain/usecases/UpdatePlan'
import { DeletePlan } from '@/domain/usecases/DeletePlan'
import { CreateRoutine } from '@/domain/usecases/CreateRoutine'
import { UpdateRoutine } from '@/domain/usecases/UpdateRoutine'
import { DeleteRoutine } from '@/domain/usecases/DeleteRoutine'
import { GetWorkoutHistory } from '@/domain/usecases/GetWorkoutHistory'
import { GetWorkoutSession } from '@/domain/usecases/GetWorkoutSession'
import { ReviewClientSession } from '@/domain/usecases/ReviewClientSession'
import { SupabasePlanRepository } from '@/infrastructure/supabase/repositories/SupabasePlanRepository'
import { SupabaseRoutineRepository } from '@/infrastructure/supabase/repositories/SupabaseRoutineRepository'
import { SupabaseWorkoutSessionRepository } from '@/infrastructure/supabase/repositories/SupabaseWorkoutSessionRepository'
import { supabase } from '@/infrastructure/supabase/client'

export type GymRoutineInput = Omit<CreateRoutineInput, 'userId' | 'orgId' | 'isTemplate'>
export type GymRoutineUpdate = Omit<UpdateRoutineInput, 'targetUserId'>

/**
 * One gym member's gym plans and routines, as the gym's staff see them (P36.4b). Every write goes
 * to the loaded member in the loaded gym; the database decides who may (shared pool, owner-only
 * delete). Separate from Trainer Mode's clientDetailStore so personal coaching is untouched.
 * Never persisted; cleared on sign-out.
 */
export interface GymMemberState {
  orgId: string | null
  memberId: string | null
  plans: Plan[]
  routines: Routine[]
  /** The member's workouts, newest first (P36.6) */
  sessions: WorkoutSession[]
  loading: boolean
  error: string | null
  load: (orgId: string, memberId: string) => Promise<void>
  createPlan: (name: string) => Promise<Plan>
  renamePlan: (id: string, name: string) => Promise<Plan>
  deletePlan: (id: string) => Promise<void>
  createRoutine: (input: GymRoutineInput) => Promise<Routine>
  updateRoutine: (input: GymRoutineUpdate) => Promise<Routine>
  deleteRoutine: (id: string) => Promise<void>
  /** One of the member's workouts: from the loaded list, else from the server (P36.6) */
  fetchSession: (memberId: string, sessionId: string) => Promise<WorkoutSession | null>
  /** Feedback on / mark reviewed a finished workout; the loaded list is updated in place */
  reviewSession: (sessionId: string, review: { feedback: string | null; reviewed: boolean }) => Promise<SessionReview>
  reset: () => void
}

export interface GymMemberUseCases {
  getAllPlans: GetAllPlans
  getAllRoutines: GetAllRoutines
  createPlan: CreatePlan
  updatePlan: UpdatePlan
  deletePlan: DeletePlan
  createRoutine: CreateRoutine
  updateRoutine: UpdateRoutine
  deleteRoutine: DeleteRoutine
  getWorkoutHistory: GetWorkoutHistory
  getWorkoutSession: GetWorkoutSession
  reviewSession: ReviewClientSession
}

const initialState = { orgId: null, memberId: null, plans: [], routines: [], sessions: [], loading: false, error: null }

const byStartedDesc = (a: WorkoutSession, b: WorkoutSession) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()

export const createGymMemberStore = (usecases: GymMemberUseCases) =>
  create<GymMemberState>()((set, get) => {
    const target = () => {
      const { orgId, memberId } = get()
      if (!orgId || !memberId) throw new Error('No gym member selected')
      return { orgId, memberId }
    }
    // A slower answer for a member the coach already left is dropped
    const ifStill = (memberId: string, update: (s: GymMemberState) => Partial<GymMemberState>) => {
      if (get().memberId === memberId) set(update)
    }

    return {
      ...initialState,

      load: async (orgId, memberId) => {
        if (get().memberId !== memberId || get().orgId !== orgId) set({ ...initialState, orgId, memberId })
        set({ loading: true, error: null })
        try {
          const [plans, routines, sessions] = await Promise.all([
            usecases.getAllPlans.execute(memberId, orgId),
            usecases.getAllRoutines.execute(memberId, orgId),
            usecases.getWorkoutHistory.execute(memberId),
          ])
          ifStill(memberId, () => ({ plans, routines, sessions: [...sessions].sort(byStartedDesc), loading: false }))
        } catch (err) {
          ifStill(memberId, () => ({ loading: false, error: err instanceof Error ? err.message : 'Failed to load the member' }))
        }
      },

      createPlan: async (name) => {
        const { orgId, memberId } = target()
        const plan = await usecases.createPlan.execute({ name, userId: memberId, orgId })
        ifStill(memberId, (s) => ({ plans: [...s.plans, plan].sort((a, b) => a.name.localeCompare(b.name)) }))
        return plan
      },

      renamePlan: async (id, name) => {
        const { memberId } = target()
        const plan = await usecases.updatePlan.execute({ id, name, targetUserId: memberId })
        ifStill(memberId, (s) => ({ plans: s.plans.map((p) => (p.id === id ? plan : p)) }))
        return plan
      },

      deletePlan: async (id) => {
        const { memberId } = target()
        await usecases.deletePlan.execute(id, memberId)
        // The plan's routines stay, unfiled (routines.plan_id is set null)
        ifStill(memberId, (s) => ({
          plans: s.plans.filter((p) => p.id !== id),
          routines: s.routines.map((r) => (r.planId === id ? { ...r, planId: null } : r)),
        }))
      },

      createRoutine: async (input) => {
        const { orgId, memberId } = target()
        const routine = await usecases.createRoutine.execute({ ...input, userId: memberId, orgId })
        ifStill(memberId, (s) => ({ routines: [routine, ...s.routines] }))
        return routine
      },

      updateRoutine: async (input) => {
        const { memberId } = target()
        const routine = await usecases.updateRoutine.execute({ ...input, targetUserId: memberId })
        ifStill(memberId, (s) => ({ routines: s.routines.map((r) => (r.id === routine.id ? routine : r)) }))
        return routine
      },

      deleteRoutine: async (id) => {
        const { memberId } = target()
        await usecases.deleteRoutine.execute(id, memberId)
        ifStill(memberId, (s) => ({ routines: s.routines.filter((r) => r.id !== id) }))
      },

      fetchSession: async (memberId, sessionId) => {
        const { memberId: loaded, sessions } = get()
        const cached = loaded === memberId ? sessions.find((s) => s.id === sessionId) : undefined
        if (cached) return cached
        return usecases.getWorkoutSession.execute(sessionId, memberId)
      },

      reviewSession: async (sessionId, review) => {
        const result = await usecases.reviewSession.execute({ sessionId, ...review })
        set((s) => ({ sessions: s.sessions.map((x) => (x.id === sessionId ? { ...x, ...result } : x)) }))
        return result
      },

      reset: () => set({ ...initialState }),
    }
  })

const planRepo = new SupabasePlanRepository(supabase)
const routineRepo = new SupabaseRoutineRepository(supabase)
const sessionRepo = new SupabaseWorkoutSessionRepository(supabase)
export const useGymMemberStore = createGymMemberStore({
  getAllPlans: new GetAllPlans(planRepo),
  getAllRoutines: new GetAllRoutines(routineRepo),
  createPlan: new CreatePlan(planRepo),
  updatePlan: new UpdatePlan(planRepo),
  deletePlan: new DeletePlan(planRepo),
  createRoutine: new CreateRoutine(routineRepo),
  updateRoutine: new UpdateRoutine(routineRepo),
  deleteRoutine: new DeleteRoutine(routineRepo),
  getWorkoutHistory: new GetWorkoutHistory(sessionRepo),
  getWorkoutSession: new GetWorkoutSession(sessionRepo),
  reviewSession: new ReviewClientSession(sessionRepo),
})
