import { describe, it, expect, vi } from 'vitest'
import { createGymMemberStore } from '../gymMemberStore'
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
import type { IWorkoutSessionRepository } from '@/domain/repositories/IWorkoutSessionRepository'
import type { IPlanRepository } from '@/domain/repositories/IPlanRepository'
import type { IRoutineRepository } from '@/domain/repositories/IRoutineRepository'
import type { Plan } from '@/domain/entities/Plan'
import type { Routine } from '@/domain/entities/Routine'

const plan = (id: string, name: string): Plan => ({ id, name, userId: 'm1', orgId: 'o1' })
const routine = (id: string, planId: string | null = null): Routine => ({ id, name: `R ${id}`, planId, userId: 'm1', orgId: 'o1', exercises: [] })

const setup = (plans: Partial<IPlanRepository> = {}, routines: Partial<IRoutineRepository> = {}, sessions: Partial<IWorkoutSessionRepository> = {}) => {
  const planRepo = { findAll: vi.fn().mockResolvedValue([plan('p1', 'Block')]), findTemplates: vi.fn(), cloneToClient: vi.fn(), save: vi.fn(), update: vi.fn(), delete: vi.fn(), ...plans } as IPlanRepository
  const routineRepo = { findAll: vi.fn().mockResolvedValue([routine('r1', 'p1')]), findTemplates: vi.fn(), cloneToClient: vi.fn(), findById: vi.fn(), save: vi.fn(), update: vi.fn(), delete: vi.fn(), assignToPlan: vi.fn(), ...routines } as unknown as IRoutineRepository
  const sessionRepo = { findAll: vi.fn().mockResolvedValue([]), findById: vi.fn(), review: vi.fn(), ...sessions } as unknown as IWorkoutSessionRepository
  const store = createGymMemberStore({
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
  return { store, planRepo, routineRepo, sessionRepo }
}

describe('gymMemberStore (P36.4b)', () => {
  it('loads one member\'s gym plans and routines in that gym only', async () => {
    const { store, planRepo, routineRepo } = setup()
    await store.getState().load('o1', 'm1')
    expect(planRepo.findAll).toHaveBeenCalledWith('m1', 'o1')
    expect(routineRepo.findAll).toHaveBeenCalledWith('m1', 'o1')
    expect(store.getState()).toMatchObject({ orgId: 'o1', memberId: 'm1', loading: false, error: null })
    expect(store.getState().plans.map((p) => p.id)).toEqual(['p1'])
  })

  it('writes go to the loaded member in the loaded gym', async () => {
    const { store, planRepo, routineRepo } = setup(
      { save: vi.fn().mockResolvedValue(plan('p2', 'Another')) },
      { save: vi.fn().mockResolvedValue(routine('r2')) },
    )
    await store.getState().load('o1', 'm1')
    await store.getState().createPlan('Another')
    expect(planRepo.save).toHaveBeenCalledWith({ name: 'Another', userId: 'm1', orgId: 'o1' })
    await store.getState().createRoutine({ name: 'Leg day', planId: null, exercises: [] })
    expect(routineRepo.save).toHaveBeenCalledWith(expect.objectContaining({ name: 'Leg day', userId: 'm1', orgId: 'o1' }))
    expect(store.getState().plans.map((p) => p.name)).toEqual(['Another', 'Block'])
    expect(store.getState().routines.map((r) => r.id)).toEqual(['r2', 'r1'])
  })

  it('deleting a plan keeps its routines, unfiled; refusals throw for the page', async () => {
    const { store } = setup({ delete: vi.fn().mockResolvedValue(undefined) }, { delete: vi.fn().mockRejectedValue(new Error('denied')) })
    await store.getState().load('o1', 'm1')
    await store.getState().deletePlan('p1')
    expect(store.getState().plans).toEqual([])
    expect(store.getState().routines[0]?.planId).toBeNull()
    await expect(store.getState().deleteRoutine('r1')).rejects.toThrow('denied')
  })

  it('drops a slower answer for a member the coach already left, and refuses writes with nobody loaded', async () => {
    let resolve!: (p: Plan[]) => void
    const { store } = setup({ findAll: vi.fn().mockReturnValueOnce(new Promise((r) => (resolve = r))).mockResolvedValue([]) })
    const first = store.getState().load('o1', 'm1')
    await store.getState().load('o1', 'm2')
    resolve([plan('p9', 'Late')])
    await first
    expect(store.getState().memberId).toBe('m2')
    expect(store.getState().plans).toEqual([])
    store.getState().reset()
    await expect(store.getState().createPlan('X')).rejects.toThrow('No gym member selected')
  })

  it('loads the member\'s workouts newest first, serves one from the list, and keeps feedback in step (P36.6)', async () => {
    const older = { id: 's1', title: 'Older', startedAt: '2026-12-10T10:00:00Z', finishedAt: '2026-12-10T11:00:00Z', exercises: [] }
    const newer = { id: 's2', title: 'Newer', startedAt: '2026-12-17T10:00:00Z', finishedAt: '2026-12-17T11:00:00Z', exercises: [] }
    const { store, sessionRepo } = setup({}, {}, {
      findAll: vi.fn().mockResolvedValue([older, newer]),
      findById: vi.fn().mockResolvedValue({ ...older, id: 's9' }),
      review: vi.fn().mockResolvedValue({ trainerFeedback: 'Nice', reviewedAt: '2026-12-18T10:00:00Z', reviewedBy: 'me' }),
    })
    await store.getState().load('o1', 'm1')
    expect(sessionRepo.findAll).toHaveBeenCalledWith('m1')
    expect(store.getState().sessions.map((s) => s.id)).toEqual(['s2', 's1'])
    await expect(store.getState().fetchSession('m1', 's1')).resolves.toMatchObject({ title: 'Older' })
    expect(sessionRepo.findById).not.toHaveBeenCalled()
    await store.getState().fetchSession('m1', 's9')
    expect(sessionRepo.findById).toHaveBeenCalledWith('s9', 'm1')
    await store.getState().reviewSession('s1', { feedback: 'Nice', reviewed: true })
    expect(store.getState().sessions.find((s) => s.id === 's1')).toMatchObject({ trainerFeedback: 'Nice' })
  })
})
