import { describe, it, expect, vi } from 'vitest'
import { createClientDetailStore } from '../clientDetailStore'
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
  const store = createClientDetailStore({
    getAllPlans: getAllPlans as unknown as GetAllPlans,
    getAllRoutines: getAllRoutines as unknown as GetAllRoutines,
    getWorkoutHistory: getWorkoutHistory as unknown as GetWorkoutHistory,
  })
  return { store, getAllPlans, getAllRoutines, getWorkoutHistory }
}

describe('clientDetailStore', () => {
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
})
