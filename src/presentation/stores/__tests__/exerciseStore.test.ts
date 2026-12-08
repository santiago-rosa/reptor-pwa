import { describe, it, expect, vi } from 'vitest'
import type { StateStorage } from 'zustand/middleware'
import { createExerciseStore, EXERCISES_STALE_AFTER_MS } from '../exerciseStore'
import { GetAllExercises } from '@/domain/usecases/GetAllExercises'
import { CreateExercise } from '@/domain/usecases/CreateExercise'
import type { IExerciseRepository } from '@/domain/repositories/IExerciseRepository'
import type { Exercise } from '@/domain/entities/Exercise'

const createMemoryStorage = (): StateStorage => {
  const map = new Map<string, string>()
  return {
    getItem: (name) => map.get(name) ?? null,
    setItem: (name, value) => { map.set(name, value) },
    removeItem: (name) => { map.delete(name) },
  }
}

const mockExercises: Exercise[] = [
  {
    id: 'ex-1',
    name: 'Bench Press',
    muscleGroups: ['chest', 'triceps'],
    equipment: 'barbell',
    category: 'strength',
  },
  {
    id: 'ex-3',
    name: 'Squat',
    muscleGroups: ['quadriceps'],
    equipment: 'barbell',
    category: 'strength',
  },
]

const makeStore = (repo: Partial<IExerciseRepository>) => {
  const full: IExerciseRepository = { findAll: vi.fn(), create: vi.fn(), ...repo }
  const store = createExerciseStore(
    { getAllExercises: new GetAllExercises(full), createExercise: new CreateExercise(full) },
    createMemoryStorage()
  )
  return { store, repo: full }
}

describe('useExerciseStore', () => {
  it('has initial state', () => {
    const { store } = makeStore({})
    const state = store.getState()

    expect(state.exercises).toEqual([])
    expect(state.loading).toBe(false)
    expect(state.error).toBeNull()
  })

  it('fetches exercises and updates state successfully', async () => {
    const { store } = makeStore({ findAll: vi.fn().mockResolvedValue(mockExercises) })

    await store.getState().fetchExercises()

    const state = store.getState()
    expect(state.exercises).toEqual(mockExercises)
    expect(state.loading).toBe(false)
    expect(state.error).toBeNull()
    expect(state.lastFetchedAt).not.toBeNull()
  })

  it('handles fetch error and sets error message', async () => {
    const { store } = makeStore({ findAll: vi.fn().mockRejectedValue(new Error('Network error')) })

    await store.getState().fetchExercises()

    const state = store.getState()
    expect(state.exercises).toEqual([])
    expect(state.loading).toBe(false)
    expect(state.error).toBe('Network error')
  })

  it('skips fetching if already loaded and force is not set', async () => {
    const { store, repo } = makeStore({ findAll: vi.fn().mockResolvedValue(mockExercises) })

    await store.getState().fetchExercises()
    expect(repo.findAll).toHaveBeenCalledTimes(1)

    // Call again without force
    await store.getState().fetchExercises()
    expect(repo.findAll).toHaveBeenCalledTimes(1)

    // Call with force = true
    await store.getState().fetchExercises(true)
    expect(repo.findAll).toHaveBeenCalledTimes(2)
  })

  it('revalidate refetches only a stale or empty cache', async () => {
    const { store, repo } = makeStore({ findAll: vi.fn().mockResolvedValue(mockExercises) })

    await store.getState().revalidate()
    expect(repo.findAll).toHaveBeenCalledTimes(1)

    await store.getState().revalidate()
    expect(repo.findAll).toHaveBeenCalledTimes(1)

    store.setState({ lastFetchedAt: Date.now() - EXERCISES_STALE_AFTER_MS - 1 })
    await store.getState().revalidate()
    expect(repo.findAll).toHaveBeenCalledTimes(2)
  })

  it('keeps the cached list when a revalidation fails offline', async () => {
    const { store } = makeStore({ findAll: vi.fn().mockRejectedValue(new Error('offline')) })
    store.setState({ exercises: mockExercises, lastFetchedAt: null })

    await store.getState().revalidate()

    expect(store.getState().exercises).toEqual(mockExercises)
    expect(store.getState().error).toBeNull()
  })

  it('creates a custom exercise and inserts it in name order', async () => {
    const created: Exercise = {
      id: 'ex-2',
      name: 'Landmine Press',
      muscleGroups: ['chest', 'Pecho / Chest'],
      equipment: 'barbell',
      category: 'strength',
      createdBy: 'me',
      archivedAt: null,
    }
    const { store, repo } = makeStore({ create: vi.fn().mockResolvedValue(created) })
    store.setState({ exercises: mockExercises })

    const result = await store.getState().createExercise({ name: ' Landmine  Press ', muscleGroup: 'chest', equipment: 'barbell' })

    expect(result).toBe(created)
    expect(repo.create).toHaveBeenCalledWith({
      name: 'Landmine Press',
      muscleGroups: ['chest', 'Pecho / Chest'],
      equipment: 'barbell',
      category: 'strength',
    })
    expect(store.getState().exercises.map((e) => e.id)).toEqual(['ex-1', 'ex-2', 'ex-3'])
  })

  it('leaves the list alone when creating fails', async () => {
    const { store } = makeStore({ create: vi.fn().mockRejectedValue(new Error('You already have an exercise called "X"')) })
    store.setState({ exercises: mockExercises })

    await expect(store.getState().createExercise({ name: 'X', muscleGroup: 'chest', equipment: 'barbell' })).rejects.toThrow(
      'You already have an exercise called "X"'
    )
    expect(store.getState().exercises).toEqual(mockExercises)
  })

  it('reset clears the user-scoped cache', async () => {
    const { store } = makeStore({ findAll: vi.fn().mockResolvedValue(mockExercises) })
    await store.getState().fetchExercises()

    store.getState().reset()

    expect(store.getState()).toMatchObject({ exercises: [], hasFetched: false, lastFetchedAt: null, error: null })
  })
})
