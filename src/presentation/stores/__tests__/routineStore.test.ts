import { describe, it, expect, vi } from 'vitest'
import type { StateStorage } from 'zustand/middleware'
import { createRoutineStore } from '../routineStore'
import { GetAllRoutines } from '@/domain/usecases/GetAllRoutines'
import { CreateRoutine } from '@/domain/usecases/CreateRoutine'
import { UpdateRoutine } from '@/domain/usecases/UpdateRoutine'
import { DeleteRoutine } from '@/domain/usecases/DeleteRoutine'
import { AssignRoutineToPlan } from '@/domain/usecases/AssignRoutineToPlan'
import type { IRoutineRepository } from '@/domain/repositories/IRoutineRepository'
import type { Routine } from '@/domain/entities/Routine'

const createMemoryStorage = (): StateStorage => {
  const map = new Map<string, string>()
  return {
    getItem: (name) => map.get(name) ?? null,
    setItem: (name, value) => { map.set(name, value) },
    removeItem: (name) => { map.delete(name) },
  }
}

describe('useRoutineStore', () => {
  const mockRoutine: Routine = {
    id: 'r-1',
    name: 'Chest & Arms',
    planId: null,
    exercises: [],
  }

  const setupStore = (mockRepo: Partial<IRoutineRepository>, storage = createMemoryStorage()) => {
    const fullRepo = mockRepo as IRoutineRepository
    return createRoutineStore(
      {
        getAllRoutines: new GetAllRoutines(fullRepo),
        createRoutine: new CreateRoutine(fullRepo),
        updateRoutine: new UpdateRoutine(fullRepo),
        deleteRoutine: new DeleteRoutine(fullRepo),
        assignRoutineToPlan: new AssignRoutineToPlan(fullRepo),
      },
      storage
    )
  }

  it('has initial state', () => {
    const store = setupStore({})
    expect(store.getState().routines).toEqual([])
    expect(store.getState().loading).toBe(false)
    expect(store.getState().error).toBeNull()
  })

  it('fetches routines successfully', async () => {
    const store = setupStore({
      findAll: vi.fn().mockResolvedValue([mockRoutine]),
    })

    await store.getState().fetchRoutines()

    expect(store.getState().routines).toEqual([mockRoutine])
    expect(store.getState().loading).toBe(false)
  })

  it('creates routine and prepends to list', async () => {
    const store = setupStore({
      save: vi.fn().mockResolvedValue(mockRoutine),
    })

    const created = await store.getState().createRoutine({
      name: 'Chest & Arms',
      exercises: [],
    })

    expect(created).toEqual(mockRoutine)
    expect(store.getState().routines).toContainEqual(mockRoutine)
  })

  it('updates routine in place', async () => {
    const updated = { ...mockRoutine, name: 'Chest Day (Updated)' }
    const store = setupStore({
      update: vi.fn().mockResolvedValue(updated),
    })
    store.setState({ routines: [mockRoutine] })

    await store.getState().updateRoutine({ id: 'r-1', name: 'Chest Day (Updated)' })

    expect(store.getState().routines[0]!.name).toBe('Chest Day (Updated)')
  })

  it('deletes routine from list', async () => {
    const store = setupStore({
      delete: vi.fn().mockResolvedValue(undefined),
    })
    store.setState({ routines: [mockRoutine] })

    await store.getState().deleteRoutine('r-1')

    expect(store.getState().routines).toHaveLength(0)
  })

  it('assigns and removes routine from plan', async () => {
    const store = setupStore({
      assignToPlan: vi.fn().mockResolvedValue(undefined),
    })
    store.setState({ routines: [mockRoutine] })

    await store.getState().assignRoutineToPlan('r-1', 'plan-99')
    expect(store.getState().routines[0]!.planId).toBe('plan-99')

    await store.getState().removeFromPlan('r-1')
    expect(store.getState().routines[0]!.planId).toBeNull()
  })

  it('preserves cached routines when fetch fails offline and rehydrates from storage', async () => {
    const storage = createMemoryStorage()
    const onlineStore = setupStore(
      { findAll: vi.fn().mockResolvedValue([mockRoutine]) },
      storage
    )
    await onlineStore.getState().fetchRoutines()

    // Reopen offline with failing repo
    const offlineStore = setupStore(
      { findAll: vi.fn().mockRejectedValue(new Error('Network error')) },
      storage
    )
    expect(offlineStore.getState().routines).toEqual([mockRoutine])

    await offlineStore.getState().fetchRoutines(true)
    expect(offlineStore.getState().routines).toEqual([mockRoutine])
    expect(offlineStore.getState().error).toBeNull()
  })
})

describe('routine cache freshness (P22.2)', () => {
  const routine: Routine = { id: 'r-1', name: 'Push', planId: null, exercises: [] }

  const setup = (findAll: ReturnType<typeof vi.fn>, storage: StateStorage = createMemoryStorage()) => {
    const repo = { findAll } as unknown as IRoutineRepository
    return createRoutineStore(
      {
        getAllRoutines: new GetAllRoutines(repo),
        createRoutine: new CreateRoutine(repo),
        updateRoutine: new UpdateRoutine(repo),
        deleteRoutine: new DeleteRoutine(repo),
        assignRoutineToPlan: new AssignRoutineToPlan(repo),
      },
      storage
    )
  }

  it('fetches a never-loaded cache, then skips while it is fresh', async () => {
    const findAll = vi.fn().mockResolvedValue([routine])
    const store = setup(findAll)
    await store.getState().revalidate()
    expect(findAll).toHaveBeenCalledTimes(1)
    expect(store.getState().lastFetchedAt).toEqual(expect.any(Number))

    await store.getState().revalidate()
    expect(findAll).toHaveBeenCalledTimes(1)
  })

  it('refetches once the cache is older than the window', async () => {
    const findAll = vi.fn().mockResolvedValue([routine])
    const store = setup(findAll)
    store.setState({ lastFetchedAt: Date.now() - 60_000 })
    await store.getState().revalidate(30_000)
    expect(findAll).toHaveBeenCalledTimes(1)
  })

  it('shares one request between a page and a focus refresh', async () => {
    const findAll = vi.fn().mockResolvedValue([routine])
    const store = setup(findAll)
    await Promise.all([store.getState().revalidate(), store.getState().revalidate(0), store.getState().fetchRoutines(true)])
    expect(findAll).toHaveBeenCalledTimes(1)
  })

  it('keeps the last-fetched time with the cache, and a failed fetch does not mark it fresh', async () => {
    const storage = createMemoryStorage()
    const store = setup(vi.fn().mockResolvedValue([routine]), storage)
    await store.getState().revalidate()
    const saved = JSON.parse(String(storage.getItem('routines-cache'))).state
    expect(saved.lastFetchedAt).toBe(store.getState().lastFetchedAt)

    const failing = setup(vi.fn().mockRejectedValue(new Error('offline')))
    await failing.getState().revalidate()
    expect(failing.getState().lastFetchedAt).toBeNull()
  })

  it('waits for the cache before fetching, so the old cache never overwrites fresh data', async () => {
    const stale = JSON.stringify({ state: { routines: [{ ...routine, name: 'Old' }], lastFetchedAt: 1 }, version: 0 })
    let releaseCache: () => void = () => {}
    const slowStorage: StateStorage = {
      getItem: () => new Promise((r) => (releaseCache = () => r(stale))),
      setItem: () => {},
      removeItem: () => {},
    }
    const findAll = vi.fn().mockResolvedValue([{ ...routine, name: 'Fresh' }])
    const store = setup(findAll, slowStorage)
    expect(store.getState()._hasHydrated).toBe(false)

    const fetching = store.getState().fetchRoutines(true)
    await Promise.resolve()
    expect(findAll).not.toHaveBeenCalled()
    releaseCache()
    await fetching
    expect(store.getState()._hasHydrated).toBe(true)
    expect(store.getState().routines[0]?.name).toBe('Fresh')
  })
})
