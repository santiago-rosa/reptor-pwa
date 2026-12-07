import { describe, it, expect, vi } from 'vitest'
import { CreatePlan } from '../CreatePlan'
import { UpdatePlan } from '../UpdatePlan'
import { DeletePlan } from '../DeletePlan'
import { CreateRoutine } from '../CreateRoutine'
import { UpdateRoutine } from '../UpdateRoutine'
import { DeleteRoutine } from '../DeleteRoutine'
import { AssignRoutineToPlan } from '../AssignRoutineToPlan'
import type { IPlanRepository } from '../../repositories/IPlanRepository'
import type { IRoutineRepository } from '../../repositories/IRoutineRepository'

const planRepo = () =>
  ({
    findAll: vi.fn(),
    save: vi.fn().mockResolvedValue({ id: 'p1', name: 'Plan' }),
    update: vi.fn().mockResolvedValue({ id: 'p1', name: 'Plan' }),
    delete: vi.fn().mockResolvedValue(undefined),
  }) as unknown as IPlanRepository

const routineRepo = () =>
  ({
    findAll: vi.fn(),
    findById: vi.fn(),
    save: vi.fn().mockResolvedValue({ id: 'r1', name: 'R', exercises: [] }),
    update: vi.fn().mockResolvedValue({ id: 'r1', name: 'R', exercises: [] }),
    delete: vi.fn().mockResolvedValue(undefined),
    assignToPlan: vi.fn().mockResolvedValue(undefined),
  }) as unknown as IRoutineRepository

describe('write use cases with a client target (trainer)', () => {
  it('CreatePlan forwards the client as owner and never sends createdBy', async () => {
    const repo = planRepo()
    await new CreatePlan(repo).execute({ name: 'Block A', userId: 'client-1' })
    expect(repo.save).toHaveBeenCalledWith({ name: 'Block A', userId: 'client-1' })
  })

  it('UpdatePlan forwards targetUserId', async () => {
    const repo = planRepo()
    await new UpdatePlan(repo).execute({ id: 'p1', name: 'Block B', targetUserId: 'client-1' })
    expect(repo.update).toHaveBeenCalledWith({ id: 'p1', name: 'Block B', targetUserId: 'client-1' })
  })

  it('DeletePlan acts on the signed-in user by default and on a client when given', async () => {
    const repo = planRepo()
    const uc = new DeletePlan(repo)
    await uc.execute('p1')
    expect(repo.delete).toHaveBeenLastCalledWith('p1')
    await uc.execute('p1', 'client-1')
    expect(repo.delete).toHaveBeenLastCalledWith('p1', 'client-1')
  })

  it('CreateRoutine forwards the client as owner', async () => {
    const repo = routineRepo()
    const input = { name: 'Push', userId: 'client-1', planId: 'p1', exercises: [] }
    await new CreateRoutine(repo).execute(input)
    expect(repo.save).toHaveBeenCalledWith({ ...input, notes: null })
    expect(repo.save).not.toHaveBeenCalledWith(expect.objectContaining({ createdBy: expect.anything() }))
  })

  it('UpdateRoutine forwards targetUserId', async () => {
    const repo = routineRepo()
    await new UpdateRoutine(repo).execute({ id: 'r1', name: 'Pull', targetUserId: 'client-1' })
    expect(repo.update).toHaveBeenCalledWith({ id: 'r1', name: 'Pull', targetUserId: 'client-1' })
  })

  it('DeleteRoutine forwards targetUserId only when given', async () => {
    const repo = routineRepo()
    const uc = new DeleteRoutine(repo)
    await uc.execute('r1')
    expect(repo.delete).toHaveBeenLastCalledWith('r1')
    await uc.execute('r1', 'client-1')
    expect(repo.delete).toHaveBeenLastCalledWith('r1', 'client-1')
  })

  it('AssignRoutineToPlan forwards targetUserId only when given', async () => {
    const repo = routineRepo()
    const uc = new AssignRoutineToPlan(repo)
    await uc.execute('r1', 'p1')
    expect(repo.assignToPlan).toHaveBeenLastCalledWith('r1', 'p1')
    await uc.execute('r1', null, 'client-1')
    expect(repo.assignToPlan).toHaveBeenLastCalledWith('r1', null, 'client-1')
  })
})
