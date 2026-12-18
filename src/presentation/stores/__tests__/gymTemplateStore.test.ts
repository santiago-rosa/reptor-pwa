import { describe, it, expect, vi } from 'vitest'
import { createGymTemplateStore } from '../gymTemplateStore'
import { GetTemplates } from '@/domain/usecases/GetTemplates'
import { CreatePlan } from '@/domain/usecases/CreatePlan'
import { UpdatePlan } from '@/domain/usecases/UpdatePlan'
import { DeletePlan } from '@/domain/usecases/DeletePlan'
import { CreateRoutine } from '@/domain/usecases/CreateRoutine'
import { UpdateRoutine } from '@/domain/usecases/UpdateRoutine'
import { DeleteRoutine } from '@/domain/usecases/DeleteRoutine'
import { CloneGymPlanToMembers, CloneGymRoutineToMembers } from '@/domain/usecases/CloneGymTemplateToMembers'
import type { IPlanRepository } from '@/domain/repositories/IPlanRepository'
import type { IRoutineRepository } from '@/domain/repositories/IRoutineRepository'
import type { Plan } from '@/domain/entities/Plan'

const tpl = (id: string, name: string): Plan => ({ id, name, userId: null, orgId: 'o1', isTemplate: true })

const setup = () => {
  const planRepo = {
    findAll: vi.fn(), findTemplates: vi.fn().mockResolvedValue([tpl('t1', 'Block')]), cloneToClient: vi.fn(),
    cloneToGymMember: vi.fn().mockImplementation(async (_id: string, m: string) => (m === 'bad' ? Promise.reject(new Error('Not a current member of this gym')) : `copy-${m}`)),
    save: vi.fn().mockResolvedValue(tpl('t2', 'Another')), update: vi.fn().mockResolvedValue(tpl('t1', 'Block v2')), delete: vi.fn().mockResolvedValue(undefined),
  } as unknown as IPlanRepository
  const routineRepo = {
    findAll: vi.fn(), findTemplates: vi.fn().mockResolvedValue([]), cloneToClient: vi.fn(), cloneToGymMember: vi.fn().mockResolvedValue('r-copy'),
    findById: vi.fn(), save: vi.fn().mockResolvedValue({ id: 'r1', name: 'Day 1', exercises: [] }), update: vi.fn(), delete: vi.fn(), assignToPlan: vi.fn(),
  } as unknown as IRoutineRepository
  const store = createGymTemplateStore({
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
  return { store, planRepo, routineRepo }
}

describe('gymTemplateStore (P36.5b)', () => {
  it('loads the gym\'s own templates, never the coach\'s personal ones', async () => {
    const { store, planRepo, routineRepo } = setup()
    await store.getState().fetch('o1')
    expect(planRepo.findTemplates).toHaveBeenCalledWith('o1')
    expect(routineRepo.findTemplates).toHaveBeenCalledWith('o1')
    expect(store.getState()).toMatchObject({ orgId: 'o1', loading: false })
  })

  it('creates owner-less templates in the gym, and edits and deletes them as the gym\'s (null owner)', async () => {
    const { store, planRepo, routineRepo } = setup()
    await store.getState().fetch('o1')
    await store.getState().createPlan('Another')
    expect(planRepo.save).toHaveBeenCalledWith({ name: 'Another', isTemplate: true, orgId: 'o1' })
    await store.getState().createRoutine({ name: 'Day 1', planId: null, exercises: [] })
    expect(routineRepo.save).toHaveBeenCalledWith(expect.objectContaining({ isTemplate: true, orgId: 'o1' }))
    await store.getState().renamePlan('t1', 'Block v2')
    expect(planRepo.update).toHaveBeenCalledWith({ id: 't1', name: 'Block v2', targetUserId: null })
    await store.getState().deletePlan('t1')
    expect(planRepo.delete).toHaveBeenCalledWith('t1', null)
  })

  it('assigns to each member independently: one failure doesn\'t block the others', async () => {
    const { store } = setup()
    await store.getState().fetch('o1')
    const results = await store.getState().assignPlan('t1', ['m1', 'bad', 'm2'])
    expect(results).toEqual([
      { clientId: 'm1', ok: true, newId: 'copy-m1' },
      { clientId: 'bad', ok: false, error: 'Not a current member of this gym' },
      { clientId: 'm2', ok: true, newId: 'copy-m2' },
    ])
    await expect(store.getState().assignPlan('t1', [])).rejects.toMatchObject({ code: 'chooseClient' })
  })
})
