import { describe, it, expect, vi } from 'vitest'
import { GetAllPlans } from '../GetAllPlans'
import { GetAllRoutines } from '../GetAllRoutines'
import { GetWorkoutHistory } from '../GetWorkoutHistory'
import type { IPlanRepository } from '../../repositories/IPlanRepository'
import type { IRoutineRepository } from '../../repositories/IRoutineRepository'
import type { IWorkoutSessionRepository } from '../../repositories/IWorkoutSessionRepository'

describe('read use cases with targetUserId', () => {
  it('GetAllPlans reads the signed-in user by default and a client when given', async () => {
    const repo = { findAll: vi.fn().mockResolvedValue([]) } as unknown as IPlanRepository
    const uc = new GetAllPlans(repo)
    await uc.execute()
    expect(repo.findAll).toHaveBeenLastCalledWith()
    await uc.execute('client-1')
    expect(repo.findAll).toHaveBeenLastCalledWith('client-1')
  })

  it('GetAllRoutines forwards targetUserId', async () => {
    const repo = { findAll: vi.fn().mockResolvedValue([]) } as unknown as IRoutineRepository
    const uc = new GetAllRoutines(repo)
    await uc.execute()
    expect(repo.findAll).toHaveBeenLastCalledWith()
    await uc.execute('client-1')
    expect(repo.findAll).toHaveBeenLastCalledWith('client-1')
  })

  it('GetWorkoutHistory forwards targetUserId', async () => {
    const repo = { findAll: vi.fn().mockResolvedValue([]), save: vi.fn(), findById: vi.fn(), review: vi.fn(), editFinished: vi.fn(), delete: vi.fn(), findAwaitingReview: vi.fn() } as IWorkoutSessionRepository
    const uc = new GetWorkoutHistory(repo)
    await uc.execute()
    expect(repo.findAll).toHaveBeenLastCalledWith()
    await uc.execute('client-1')
    expect(repo.findAll).toHaveBeenLastCalledWith('client-1')
  })
})
