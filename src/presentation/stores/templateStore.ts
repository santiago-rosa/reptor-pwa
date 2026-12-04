import { create } from 'zustand'
import type { Plan } from '@/domain/entities/Plan'
import type { Routine } from '@/domain/entities/Routine'
import type { CreateRoutineInput, UpdateRoutineInput } from '@/domain/repositories/IRoutineRepository'
import { GetTemplates } from '@/domain/usecases/GetTemplates'
import { CreatePlan } from '@/domain/usecases/CreatePlan'
import { UpdatePlan } from '@/domain/usecases/UpdatePlan'
import { DeletePlan } from '@/domain/usecases/DeletePlan'
import { CreateRoutine } from '@/domain/usecases/CreateRoutine'
import { UpdateRoutine } from '@/domain/usecases/UpdateRoutine'
import { DeleteRoutine } from '@/domain/usecases/DeleteRoutine'
import { ClonePlanToClients, CloneRoutineToClients, type CloneResult } from '@/domain/usecases/CloneTemplateToClients'
import { SupabasePlanRepository } from '@/infrastructure/supabase/repositories/SupabasePlanRepository'
import { SupabaseRoutineRepository } from '@/infrastructure/supabase/repositories/SupabaseRoutineRepository'
import { supabase } from '@/infrastructure/supabase/client'

export type TemplateRoutineInput = Omit<CreateRoutineInput, 'userId' | 'isTemplate'>
export type TemplateRoutineUpdate = Omit<UpdateRoutineInput, 'targetUserId'>

/**
 * Trainer side: the signed-in trainer's template plans and routines (P18.2), and
 * cloning them to clients. Templates live in the trainer's own account with
 * `is_template`, so they never appear in anyone's athlete library. Online-only and
 * never persisted.
 */
export interface TemplateState {
  plans: Plan[]
  routines: Routine[]
  loading: boolean
  error: string | null
  hasFetched: boolean
  fetchTemplates: (force?: boolean) => Promise<void>
  createPlan: (name: string) => Promise<Plan>
  renamePlan: (id: string, name: string) => Promise<Plan>
  deletePlan: (id: string) => Promise<void>
  createRoutine: (input: TemplateRoutineInput) => Promise<Routine>
  updateRoutine: (input: TemplateRoutineUpdate) => Promise<Routine>
  deleteRoutine: (id: string) => Promise<void>
  /** Deep-copy a template plan to each client; one result per client */
  assignPlan: (templatePlanId: string, clientIds: string[]) => Promise<CloneResult[]>
  /** Deep-copy a template routine to each client (as a loose routine); one result per client */
  assignRoutine: (templateRoutineId: string, clientIds: string[]) => Promise<CloneResult[]>
  reset: () => void
}

export interface TemplateUseCases {
  getTemplates: GetTemplates
  createPlan: CreatePlan
  updatePlan: UpdatePlan
  deletePlan: DeletePlan
  createRoutine: CreateRoutine
  updateRoutine: UpdateRoutine
  deleteRoutine: DeleteRoutine
  clonePlan: ClonePlanToClients
  cloneRoutine: CloneRoutineToClients
}

const initialState = { plans: [], routines: [], loading: false, error: null, hasFetched: false }

export const createTemplateStore = (usecases: TemplateUseCases) =>
  create<TemplateState>()((set, get) => ({
    ...initialState,

    fetchTemplates: async (force = false) => {
      if (!force && get().hasFetched) return
      set({ loading: true, error: null })
      try {
        const { plans, routines } = await usecases.getTemplates.execute()
        set({ plans, routines, loading: false, hasFetched: true })
      } catch (err) {
        set({ loading: false, error: err instanceof Error ? err.message : 'Failed to load templates' })
      }
    },

    createPlan: async (name) => {
      const plan = await usecases.createPlan.execute({ name, isTemplate: true })
      set((s) => ({ plans: [...s.plans, plan] }))
      return plan
    },

    renamePlan: async (id, name) => {
      const plan = await usecases.updatePlan.execute({ id, name })
      set((s) => ({ plans: s.plans.map((p) => (p.id === id ? plan : p)) }))
      return plan
    },

    deletePlan: async (id) => {
      await usecases.deletePlan.execute(id)
      // The DB detaches the plan's routines (ON DELETE SET NULL); mirror that locally
      set((s) => ({
        plans: s.plans.filter((p) => p.id !== id),
        routines: s.routines.map((r) => (r.planId === id ? { ...r, planId: null } : r)),
      }))
    },

    createRoutine: async (input) => {
      const routine = await usecases.createRoutine.execute({ ...input, isTemplate: true })
      set((s) => ({ routines: [routine, ...s.routines] }))
      return routine
    },

    updateRoutine: async (input) => {
      const routine = await usecases.updateRoutine.execute(input)
      set((s) => ({ routines: s.routines.map((r) => (r.id === routine.id ? routine : r)) }))
      return routine
    },

    deleteRoutine: async (id) => {
      await usecases.deleteRoutine.execute(id)
      set((s) => ({ routines: s.routines.filter((r) => r.id !== id) }))
    },

    assignPlan: (templatePlanId, clientIds) => usecases.clonePlan.execute(templatePlanId, clientIds),

    assignRoutine: (templateRoutineId, clientIds) => usecases.cloneRoutine.execute(templateRoutineId, clientIds),

    reset: () => set({ ...initialState }),
  }))

const planRepo = new SupabasePlanRepository(supabase)
const routineRepo = new SupabaseRoutineRepository(supabase)
export const useTemplateStore = createTemplateStore({
  getTemplates: new GetTemplates(planRepo, routineRepo),
  createPlan: new CreatePlan(planRepo),
  updatePlan: new UpdatePlan(planRepo),
  deletePlan: new DeletePlan(planRepo),
  createRoutine: new CreateRoutine(routineRepo),
  updateRoutine: new UpdateRoutine(routineRepo),
  deleteRoutine: new DeleteRoutine(routineRepo),
  clonePlan: new ClonePlanToClients(planRepo),
  cloneRoutine: new CloneRoutineToClients(routineRepo),
})
