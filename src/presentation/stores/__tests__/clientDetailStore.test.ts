import { describe, it, expect, vi } from 'vitest'
import { createClientDetailStore, type ClientDetailUseCases } from '../clientDetailStore'
import type { GetAllPlans } from '@/domain/usecases/GetAllPlans'
import type { GetAllRoutines } from '@/domain/usecases/GetAllRoutines'
import type { GetWorkoutHistory } from '@/domain/usecases/GetWorkoutHistory'

const make = (overrides: { plans?: ReturnType<typeof vi.fn>; routines?: ReturnType<typeof vi.fn>; history?: ReturnType<typeof vi.fn> } = {}) => {
  const getAllPlans = { execute: overrides.plans ?? vi.fn().mockResolvedValue([{ id: 'p', name: 'Plan' }]) }
  const getAllRoutines = { execute: overrides.routines ?? vi.fn().mockResolvedValue([]) }
  const getWorkoutHistory = {
    execute:
      overrides.history ??
      vi.fn().mockResolvedValue([
        { id: 'a', title: 'A', startedAt: '2026-11-01T10:00:00Z', exercises: [] },
        { id: 'b', title: 'B', startedAt: '2026-12-01T10:00:00Z', exercises: [] },
      ]),
  }
  const writes = {
    createPlan: { execute: vi.fn().mockResolvedValue({ id: 'p-new', name: 'New Plan', userId: 'c-1', createdBy: 't' }) },
    updatePlan: { execute: vi.fn().mockResolvedValue({ id: 'p', name: 'Renamed', userId: 'c-1' }) },
    deletePlan: { execute: vi.fn().mockResolvedValue(undefined) },
    createRoutine: { execute: vi.fn().mockResolvedValue({ id: 'r-new', name: 'Push', userId: 'c-1', exercises: [] }) },
    updateRoutine: { execute: vi.fn().mockResolvedValue({ id: 'r-1', name: 'Pull', userId: 'c-1', planId: 'p', exercises: [] }) },
    deleteRoutine: { execute: vi.fn().mockResolvedValue(undefined) },
    assignRoutineToPlan: { execute: vi.fn().mockResolvedValue(undefined) },
    getWorkoutSession: { execute: vi.fn().mockResolvedValue({ id: 'remote', title: 'Fetched', startedAt: '2026-12-02T10:00:00Z', exercises: [] }) },
    reviewSession: { execute: vi.fn().mockResolvedValue({ trainerFeedback: 'Nice', reviewedAt: '2026-12-02T12:00:00Z', reviewedBy: 't' }) },
  }
  const store = createClientDetailStore({
    getAllPlans: getAllPlans as unknown as GetAllPlans,
    getAllRoutines: getAllRoutines as unknown as GetAllRoutines,
    getWorkoutHistory: getWorkoutHistory as unknown as GetWorkoutHistory,
    ...(writes as unknown as Omit<ClientDetailUseCases, 'getAllPlans' | 'getAllRoutines' | 'getWorkoutHistory'>),
  })
  return { store, getAllPlans, getAllRoutines, getWorkoutHistory, writes }
}

describe('clientDetailStore', () => {
  it('reviews a workout and updates it in the loaded history (P20.2)', async () => {
    const { store, writes } = make()
    await store.getState().loadClient('c-1')
    const review = await store.getState().reviewSession('a', { feedback: 'Nice', reviewed: true })
    expect(writes.reviewSession.execute).toHaveBeenCalledWith({ sessionId: 'a', feedback: 'Nice', reviewed: true })
    expect(review.trainerFeedback).toBe('Nice')
    expect(store.getState().sessions.find((s) => s.id === 'a')).toMatchObject({ trainerFeedback: 'Nice', reviewedAt: '2026-12-02T12:00:00Z' })
  })

  it('fetchSession serves a loaded session without a request', async () => {
    const { store, writes } = make()
    await store.getState().loadClient('c-1')
    expect((await store.getState().fetchSession('c-1', 'a'))?.title).toBe('A')
    expect(writes.getWorkoutSession.execute).not.toHaveBeenCalled()
  })

  it("fetchSession fetches with the client's id when the session isn't loaded (deep link)", async () => {
    const { store, writes } = make()
    const session = await store.getState().fetchSession('c-9', 'remote')
    expect(writes.getWorkoutSession.execute).toHaveBeenCalledWith('remote', 'c-9')
    expect(session?.title).toBe('Fetched')
    expect(store.getState().clientId).toBeNull() // no state change
  })

  it("fetchSession never serves another client's loaded session", async () => {
    const { store, writes } = make()
    await store.getState().loadClient('c-1')
    await store.getState().fetchSession('c-2', 'a')
    expect(writes.getWorkoutSession.execute).toHaveBeenCalledWith('a', 'c-2')
  })

  it("loads the client's plans, routines and sessions (newest first) by client id", async () => {
    const { store, getAllPlans, getAllRoutines, getWorkoutHistory } = make()
    await store.getState().loadClient('c-1')
    expect(getAllPlans.execute).toHaveBeenCalledWith('c-1')
    expect(getAllRoutines.execute).toHaveBeenCalledWith('c-1')
    expect(getWorkoutHistory.execute).toHaveBeenCalledWith('c-1')
    const s = store.getState()
    expect(s.clientId).toBe('c-1')
    expect(s.plans).toHaveLength(1)
    expect(s.sessions.map((x) => x.id)).toEqual(['b', 'a'])
    expect(s.loading).toBe(false)
  })

  it("clears the previous client's data when switching clients", async () => {
    let resolve!: (v: unknown[]) => void
    const plans = vi.fn().mockResolvedValueOnce([{ id: 'p', name: 'Plan' }]).mockReturnValueOnce(new Promise((r) => (resolve = r)))
    const { store } = make({ plans })
    await store.getState().loadClient('c-1')
    const pending = store.getState().loadClient('c-2')
    expect(store.getState().plans).toEqual([])
    expect(store.getState().clientId).toBe('c-2')
    resolve([])
    await pending
  })

  it('ignores a stale response after switching clients', async () => {
    let resolveFirst!: (v: unknown[]) => void
    const plans = vi
      .fn()
      .mockReturnValueOnce(new Promise((r) => (resolveFirst = r)))
      .mockResolvedValueOnce([{ id: 'p2', name: 'Second' }])
    const { store } = make({ plans })
    const first = store.getState().loadClient('c-1')
    await store.getState().loadClient('c-2')
    resolveFirst([{ id: 'p1', name: 'First' }])
    await first
    expect(store.getState().clientId).toBe('c-2')
    expect(store.getState().plans).toEqual([{ id: 'p2', name: 'Second' }])
  })

  it('reports errors and resets', async () => {
    const { store } = make({ history: vi.fn().mockRejectedValue(new Error('boom')) })
    await store.getState().loadClient('c-1')
    expect(store.getState().error).toBe('boom')
    expect(store.getState().loading).toBe(false)
    store.getState().reset()
    expect(store.getState()).toMatchObject({ clientId: null, plans: [], sessions: [], error: null })
  })

  describe('writes for the loaded client', () => {
    const loaded = async () => {
      const ctx = make({
        routines: vi.fn().mockResolvedValue([
          { id: 'r-1', name: 'Upper', planId: 'p', userId: 'c-1', exercises: [] },
          { id: 'r-2', name: 'Lower', planId: null, userId: 'c-1', exercises: [] },
        ]),
      })
      await ctx.store.getState().loadClient('c-1')
      return ctx
    }

    it('creates a plan owned by the client', async () => {
      const { store, writes } = await loaded()
      await store.getState().createPlan('New Plan')
      expect(writes.createPlan.execute).toHaveBeenCalledWith({ name: 'New Plan', userId: 'c-1' })
      expect(store.getState().plans.map((p) => p.id)).toEqual(['p', 'p-new'])
    })

    it('renames a plan with the client as target', async () => {
      const { store, writes } = await loaded()
      await store.getState().renamePlan('p', 'Renamed')
      expect(writes.updatePlan.execute).toHaveBeenCalledWith({ id: 'p', name: 'Renamed', targetUserId: 'c-1' })
      expect(store.getState().plans[0]?.name).toBe('Renamed')
    })

    it('deletes a plan and detaches its routines locally', async () => {
      const { store, writes } = await loaded()
      await store.getState().deletePlan('p')
      expect(writes.deletePlan.execute).toHaveBeenCalledWith('p', 'c-1')
      expect(store.getState().plans).toEqual([])
      expect(store.getState().routines.find((r) => r.id === 'r-1')?.planId).toBeNull()
    })

    it('creates, updates and deletes routines for the client', async () => {
      const { store, writes } = await loaded()
      await store.getState().createRoutine({ name: 'Push', planId: null, exercises: [] })
      expect(writes.createRoutine.execute).toHaveBeenCalledWith({ name: 'Push', planId: null, exercises: [], userId: 'c-1' })
      expect(store.getState().routines[0]?.id).toBe('r-new')

      await store.getState().updateRoutine({ id: 'r-1', name: 'Pull' })
      expect(writes.updateRoutine.execute).toHaveBeenCalledWith({ id: 'r-1', name: 'Pull', targetUserId: 'c-1' })
      expect(store.getState().routines.find((r) => r.id === 'r-1')?.name).toBe('Pull')

      await store.getState().deleteRoutine('r-2')
      expect(writes.deleteRoutine.execute).toHaveBeenCalledWith('r-2', 'c-1')
      expect(store.getState().routines.map((r) => r.id)).toEqual(['r-new', 'r-1'])
    })

    it('moves a routine between plans for the client', async () => {
      const { store, writes } = await loaded()
      await store.getState().assignRoutineToPlan('r-2', 'p')
      expect(writes.assignRoutineToPlan.execute).toHaveBeenCalledWith('r-2', 'p', 'c-1')
      expect(store.getState().routines.find((r) => r.id === 'r-2')?.planId).toBe('p')
    })

    it('refuses to write without a loaded client and never calls the use case', async () => {
      const { store, writes } = make()
      await expect(store.getState().createPlan('X')).rejects.toThrow('No client selected')
      expect(writes.createPlan.execute).not.toHaveBeenCalled()
    })

    it("propagates errors and leaves the client's data unchanged", async () => {
      const { store, writes } = await loaded()
      writes.deleteRoutine.execute.mockRejectedValueOnce(new Error('denied'))
      await expect(store.getState().deleteRoutine('r-1')).rejects.toThrow('denied')
      expect(store.getState().routines).toHaveLength(2)
    })

    it("doesn't apply a write's result after switching to another client", async () => {
      const { store, writes } = await loaded()
      let resolve!: (v: unknown) => void
      writes.createPlan.execute.mockReturnValueOnce(new Promise((r) => (resolve = r)))
      const pending = store.getState().createPlan('Late')
      store.getState().reset()
      await store.getState().loadClient('c-2')
      resolve({ id: 'late', name: 'Late', userId: 'c-1' })
      await pending
      expect(store.getState().plans.some((p) => p.id === 'late')).toBe(false)
    })
  })
})
