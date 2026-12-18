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
import { CloneGymPlanToMembers, CloneGymRoutineToMembers } from '@/domain/usecases/CloneGymTemplateToMembers'
import type { CloneResult } from '@/domain/usecases/CloneTemplateToClients'
import { SupabasePlanRepository } from '@/infrastructure/supabase/repositories/SupabasePlanRepository'
import { SupabaseRoutineRepository } from '@/infrastructure/supabase/repositories/SupabaseRoutineRepository'
import { supabase } from '@/infrastructure/supabase/client'

export type GymTemplateRoutineInput = Omit<CreateRoutineInput, 'userId' | 'orgId' | 'isTemplate'>
export type GymTemplateRoutineUpdate = Omit<UpdateRoutineInput, 'targetUserId'>

/**
 * A gym's own template library (P36.5b): owner-less plans and routines every coach of the gym
 * shares; only the owner deletes (the database enforces it). Assigning copies one into members'
 * gym plans. Separate from Trainer Mode's templateStore, so personal templates never mix with the
 * gym's (rule 11). Never persisted; cleared on sign-out.
 */
export interface GymTemplateState {
  orgId: string | null
  plans: Plan[]
  routines: Routine[]
  loading: boolean
  error: string | null
  fetch: (orgId: string) => Promise<void>
  createPlan: (name: string) => Promise<Plan>
  renamePlan: (id: string, name: string) => Promise<Plan>
  deletePlan: (id: string) => Promise<void>
  createRoutine: (input: GymTemplateRoutineInput) => Promise<Routine>
  updateRoutine: (input: GymTemplateRoutineUpdate) => Promise<Routine>
  deleteRoutine: (id: string) => Promise<void>
  assignPlan: (templatePlanId: string, memberIds: string[]) => Promise<CloneResult[]>
  assignRoutine: (templateRoutineId: string, memberIds: string[]) => Promise<CloneResult[]>
  reset: () => void
}

export interface GymTemplateUseCases {
  getTemplates: GetTemplates
  createPlan: CreatePlan
  updatePlan: UpdatePlan
  deletePlan: DeletePlan
  createRoutine: CreateRoutine
  updateRoutine: UpdateRoutine
  deleteRoutine: DeleteRoutine
  clonePlan: CloneGymPlanToMembers
  cloneRoutine: CloneGymRoutineToMembers
}

const initialState = { orgId: null, plans: [], routines: [], loading: false, error: null }

/** A gym's own templates have no owner: `null` targets them (see the repositories) */
const GYM_OWNED = null

export const createGymTemplateStore = (usecases: GymTemplateUseCases) =>
  create<GymTemplateState>()((set, get) => {
    const gym = () => {
      const orgId = get().orgId
      if (!orgId) throw new Error('No gym selected')
      return orgId
    }
    const ifStill = (orgId: string, update: (s: GymTemplateState) => Partial<GymTemplateState>) => {
      if (get().orgId === orgId) set(update)
    }

    return {
      ...initialState,

      fetch: async (orgId) => {
        if (get().orgId !== orgId) set({ ...initialState, orgId })
        set({ loading: true, error: null })
        try {
          const { plans, routines } = await usecases.getTemplates.execute(orgId)
          ifStill(orgId, () => ({ plans, routines, loading: false }))
        } catch (err) {
          ifStill(orgId, () => ({ loading: false, error: err instanceof Error ? err.message : 'Failed to load templates' }))
        }
      },

      createPlan: async (name) => {
        const orgId = gym()
        const plan = await usecases.createPlan.execute({ name, isTemplate: true, orgId })
        ifStill(orgId, (s) => ({ plans: [...s.plans, plan].sort((a, b) => a.name.localeCompare(b.name)) }))
        return plan
      },

      renamePlan: async (id, name) => {
        const orgId = gym()
        const plan = await usecases.updatePlan.execute({ id, name, targetUserId: GYM_OWNED })
        ifStill(orgId, (s) => ({ plans: s.plans.map((p) => (p.id === id ? plan : p)) }))
        return plan
      },

      deletePlan: async (id) => {
        const orgId = gym()
        await usecases.deletePlan.execute(id, GYM_OWNED)
        // The plan's template routines stay, unfiled (ON DELETE SET NULL)
        ifStill(orgId, (s) => ({
          plans: s.plans.filter((p) => p.id !== id),
          routines: s.routines.map((r) => (r.planId === id ? { ...r, planId: null } : r)),
        }))
      },

      createRoutine: async (input) => {
        const orgId = gym()
        const routine = await usecases.createRoutine.execute({ ...input, isTemplate: true, orgId })
        ifStill(orgId, (s) => ({ routines: [routine, ...s.routines] }))
        return routine
      },

      updateRoutine: async (input) => {
        const orgId = gym()
        const routine = await usecases.updateRoutine.execute({ ...input, targetUserId: GYM_OWNED })
        ifStill(orgId, (s) => ({ routines: s.routines.map((r) => (r.id === routine.id ? routine : r)) }))
        return routine
      },

      deleteRoutine: async (id) => {
        const orgId = gym()
        await usecases.deleteRoutine.execute(id, GYM_OWNED)
        ifStill(orgId, (s) => ({ routines: s.routines.filter((r) => r.id !== id) }))
      },

      assignPlan: (templatePlanId, memberIds) => usecases.clonePlan.execute(templatePlanId, memberIds),
      assignRoutine: (templateRoutineId, memberIds) => usecases.cloneRoutine.execute(templateRoutineId, memberIds),

      reset: () => set({ ...initialState }),
    }
  })

const planRepo = new SupabasePlanRepository(supabase)
const routineRepo = new SupabaseRoutineRepository(supabase)
export const useGymTemplateStore = createGymTemplateStore({
  getTemplates: new GetTemplates(planRepo, routineRepo),
  createPlan: new CreatePlan(planRepo),
  updatePlan: new UpdatePlan(planRepo),
  deletePlan: new DeletePlan(planRepo),
  createRoutine: new CreateRoutine(routineRepo),
  updateRoutine: new UpdateRoutine(routineRepo),
  deleteRoutine: new DeleteRoutine(routineRepo),
  clonePlan: new CloneGymPlanToMembers(planRepo),
  cloneRoutine: new CloneGymRoutineToMembers(routineRepo),
})
