import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createWorkoutSessionStore } from '../workoutSessionStore'
import { StartSession } from '@/domain/usecases/StartSession'
import { FinishSession } from '@/domain/usecases/FinishSession'
import type { IWorkoutSessionRepository } from '@/domain/repositories/IWorkoutSessionRepository'
import type { Routine } from '@/domain/entities/Routine'
import type { StateStorage } from 'zustand/middleware'

describe('useWorkoutSessionStore', () => {
  const memoryMap = new Map<string, string>()
  const mockStorage: StateStorage = {
    getItem: (name) => memoryMap.get(name) ?? null,
    setItem: (name, val) => {
      memoryMap.set(name, val)
    },
    removeItem: (name) => {
      memoryMap.delete(name)
    },
  }

  const mockRepo: IWorkoutSessionRepository = {
    save: vi.fn().mockImplementation((s) => Promise.resolve(s)),
    review: vi.fn(), editFinished: vi.fn(), delete: vi.fn(), findAwaitingReview: vi.fn(),
    findById: vi.fn(),
    findAll: vi.fn(),
  }

  let store: ReturnType<typeof createWorkoutSessionStore>

  beforeEach(() => {
    vi.clearAllMocks()
    memoryMap.clear()
    store = createWorkoutSessionStore(
      {
        startSession: new StartSession(),
        finishSession: new FinishSession(mockRepo),
      },
      mockStorage
    )
  })

  it('has initial state', () => {
    const state = store.getState()
    expect(state.activeSession).toBeNull()
    expect(state.isSaving).toBe(false)
    expect(state.error).toBeNull()
  })

  it('starts an empty session', () => {
    store.getState().startEmpty('Arm Blaster')
    const state = store.getState()
    expect(state.activeSession).not.toBeNull()
    expect(state.activeSession?.title).toBe('Arm Blaster')
    expect(state.activeSession?.exercises).toEqual([])
  })

  it('starts a session from a routine', () => {
    const routine: Routine = {
      id: 'r-1',
      name: 'Legs',
      exercises: [
        {
          exerciseId: 'ex-squat',
          exerciseName: 'Squat',
          orderIndex: 0,
          sets: 3,
          repsMin: 5,
        },
      ],
    }

    store.getState().startFromRoutine(routine)
    const session = store.getState().activeSession!
    expect(session.title).toBe('Legs')
    expect(session.routineId).toBe('r-1')
    expect(session.exercises).toHaveLength(1)
    expect(session.exercises[0]!.sets).toHaveLength(3)
  })

  it('updates set weight, reps, and rpe', () => {
    store.getState().startEmpty()
    store.getState().addExercise({ id: 'ex-1', name: 'Bench Press' })

    store.getState().updateSet('ex-1', 1, { weightKg: 80, reps: 6, rpe: 8.5 })

    const session = store.getState().activeSession!
    expect(session.exercises[0]!.sets[0]!.weightKg).toBe(80)
    expect(session.exercises[0]!.sets[0]!.reps).toBe(6)
    expect(session.exercises[0]!.sets[0]!.rpe).toBe(8.5)
  })

  it('marks a set type without touching weight, reps or RPE, and new sets start normal (P24.1)', () => {
    store.getState().startEmpty()
    store.getState().addExercise({ id: 'ex-1', name: 'Squat' })
    store.getState().updateSet('ex-1', 1, { weightKg: 60, reps: 10, rpe: 6 })

    store.getState().updateSet('ex-1', 1, { setType: 'warmup' })
    let sets = store.getState().activeSession!.exercises[0]!.sets
    expect(sets[0]).toMatchObject({ setType: 'warmup', weightKg: 60, reps: 10, rpe: 6 })

    store.getState().updateSet('ex-1', 1, { weightKg: 65 })
    expect(store.getState().activeSession!.exercises[0]!.sets[0]!.setType).toBe('warmup')

    store.getState().addSet('ex-1')
    sets = store.getState().activeSession!.exercises[0]!.sets
    expect(sets[1]!.setType).toBeUndefined()
  })

  it('links and unlinks exercises into a superset mid-workout (P24.2b)', () => {
    store.getState().startEmpty()
    store.getState().addExercise({ id: 'ex-1', name: 'Bench' })
    store.getState().addExercise({ id: 'ex-2', name: 'Row' })
    store.getState().addExercise({ id: 'ex-3', name: 'Curl' })
    const groups = () => store.getState().activeSession!.exercises.map((e) => e.supersetGroup ?? null)

    store.getState().toggleSupersetWithNext(1)
    expect(groups()).toEqual([null, 1, 1])
    store.getState().toggleSupersetWithNext(0)
    expect(groups()).toEqual([1, 1, 1])
    store.getState().toggleSupersetWithNext(1)
    expect(groups()).toEqual([1, 1, null])
  })

  it('moves an exercise mid-workout, renumbering orderIndex and keeping its sets (P24.2c)', () => {
    store.getState().startEmpty()
    store.getState().addExercise({ id: 'ex-1', name: 'Bench' })
    store.getState().addExercise({ id: 'ex-2', name: 'Row' })
    store.getState().addExercise({ id: 'ex-3', name: 'Curl' })
    store.getState().updateSet('ex-3', 1, { weightKg: 20 })
    store.getState().toggleSupersetWithNext(0)

    store.getState().moveExercise(2, 1) // Curl between Bench and Row joins their superset
    const exercises = store.getState().activeSession!.exercises
    expect(exercises.map((e) => [e.exerciseId, e.orderIndex, e.supersetGroup])).toEqual([['ex-1', 0, 1], ['ex-3', 1, 1], ['ex-2', 2, 1]])
    expect(exercises[1]!.sets[0]!.weightKg).toBe(20)
  })

  it("keeps the athlete's note on an exercise as typed (cleaned on finish) (P24.3)", () => {
    store.getState().startEmpty()
    store.getState().addExercise({ id: 'ex-1', name: 'Leg Press' })
    store.getState().updateExerciseNotes('ex-1', 'Seat on 4 ')
    expect(store.getState().activeSession!.exercises[0]!.athleteNotes).toBe('Seat on 4 ')
  })

  it('keeps the "How did you feel?" rating and note on the workout until it is finished (P24.4)', () => {
    store.getState().startEmpty()
    store.getState().setFeeling(5, 'Felt strong ')
    expect(store.getState().activeSession).toMatchObject({ feeling: 5, feelingNote: 'Felt strong ' })
    store.getState().setFeeling(null, '')
    expect(store.getState().activeSession).toMatchObject({ feeling: null, feelingNote: '' })
  })

  it('toggles set logged completion', () => {
    store.getState().startEmpty()
    store.getState().addExercise({ id: 'ex-1', name: 'Bench Press' })

    expect(store.getState().activeSession!.exercises[0]!.sets[0]!.isCompleted).toBe(false)

    store.getState().toggleSetLogged('ex-1', 1)
    expect(store.getState().activeSession!.exercises[0]!.sets[0]!.isCompleted).toBe(true)

    store.getState().toggleSetLogged('ex-1', 1)
    expect(store.getState().activeSession!.exercises[0]!.sets[0]!.isCompleted).toBe(false)
  })

  it('adds and removes set with constraint', () => {
    store.getState().startEmpty()
    store.getState().addExercise({ id: 'ex-1', name: 'Deadlift' })
    store.getState().updateSet('ex-1', 1, { weightKg: 140, reps: 5 })

    // Add set copies previous weight and reps
    store.getState().addSet('ex-1')
    let ex = store.getState().activeSession!.exercises[0]!
    expect(ex.sets).toHaveLength(2)
    expect(ex.sets[1]!.setNumber).toBe(2)
    expect(ex.sets[1]!.weightKg).toBe(140)

    // Remove last set
    store.getState().removeLastSet('ex-1')
    ex = store.getState().activeSession!.exercises[0]!
    expect(ex.sets).toHaveLength(1)

    // Cannot remove when only 1 set remains
    store.getState().removeLastSet('ex-1')
    ex = store.getState().activeSession!.exercises[0]!
    expect(ex.sets).toHaveLength(1)
  })

  it('finishes session and clears active session', async () => {
    store.getState().startEmpty('Chest Day')
    const saved = await store.getState().finishSession()

    expect(saved.title).toBe('Chest Day')
    expect(saved.finishedAt).toBeInstanceOf(Date)
    expect(store.getState().activeSession).toBeNull()
    expect(store.getState().isSaving).toBe(false)
  })

  it('discards active session', () => {
    store.getState().startEmpty('Morning Workout')
    expect(store.getState().activeSession).not.toBeNull()

    store.getState().discard()
    expect(store.getState().activeSession).toBeNull()
  })

  it('prevents adding duplicate exercises to active session', () => {
    store.getState().startEmpty('Morning Workout')
    store.getState().addExercise({ id: 'ex-1', name: 'Deadlift' })
    expect(store.getState().activeSession!.exercises).toHaveLength(1)

    // Attempt to add same exercise
    store.getState().addExercise({ id: 'ex-1', name: 'Deadlift' })
    expect(store.getState().activeSession!.exercises).toHaveLength(1)

    // Add different exercise
    store.getState().addExercise({ id: 'ex-2', name: 'Squat' })
    expect(store.getState().activeSession!.exercises).toHaveLength(2)
  })

  it('rehydrates active session from async storage and sets _hasHydrated', async () => {
    const asyncMap = new Map<string, string>()
    const asyncStorage: StateStorage = {
      getItem: async (name) => asyncMap.get(name) ?? null,
      setItem: async (name, val) => {
        asyncMap.set(name, val)
      },
      removeItem: async (name) => {
        asyncMap.delete(name)
      },
    }

    const firstStore = createWorkoutSessionStore(
      {
        startSession: new StartSession(),
        finishSession: new FinishSession(mockRepo),
      },
      asyncStorage
    )
    firstStore.getState().startEmpty('Leg Day')
    firstStore.getState().addExercise({ id: 'ex-squat', name: 'Squat' })
    firstStore.getState().updateSet('ex-squat', 1, { weightKg: 100, reps: 5 })

    // Wait for async persist write
    await new Promise((r) => setTimeout(r, 10))

    // Simulate reopening app with a fresh store instance reading the same storage
    const reopenedStore = createWorkoutSessionStore(
      {
        startSession: new StartSession(),
        finishSession: new FinishSession(mockRepo),
      },
      asyncStorage
    )

    await vi.waitFor(() => {
      expect(reopenedStore.getState()._hasHydrated).toBe(true)
    })

    const restored = reopenedStore.getState().activeSession
    expect(restored?.title).toBe('Leg Day')
    expect(restored?.exercises[0]?.sets[0]?.weightKg).toBe(100)
    expect(restored?.exercises[0]?.sets[0]?.reps).toBe(5)
  })

  it('hands a session saved online to history right away, but not a queued one (P22.2)', async () => {
    const savedToHistory: unknown[] = []
    const withHistory = createWorkoutSessionStore(
      { startSession: new StartSession(), finishSession: new FinishSession(mockRepo) },
      mockStorage,
      () => {},
      (s) => savedToHistory.push(s)
    )
    withHistory.getState().startEmpty('Online Push')
    const saved = await withHistory.getState().finishSession()
    expect(savedToHistory).toEqual([saved])

    const onLineSpy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    try {
      withHistory.getState().startEmpty('Offline Push')
      await withHistory.getState().finishSession()
      expect(savedToHistory).toHaveLength(1)
    } finally {
      onLineSpy.mockRestore()
    }
  })

  it('queues finished session locally when navigator.onLine is false', async () => {
    const queued: unknown[] = []
    const offlineCapableStore = createWorkoutSessionStore(
      {
        startSession: new StartSession(),
        finishSession: new FinishSession(mockRepo),
      },
      mockStorage,
      (s) => queued.push(s)
    )

    const onLineSpy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    try {
      offlineCapableStore.getState().startEmpty('Offline Push')
      const saved = await offlineCapableStore.getState().finishSession()

      expect(mockRepo.save).not.toHaveBeenCalled()
      expect(saved.title).toBe('Offline Push')
      expect(saved.finishedAt).toBeInstanceOf(Date)
      expect(offlineCapableStore.getState().activeSession).toBeNull()
      expect(offlineCapableStore.getState().isSaving).toBe(false)
      expect(offlineCapableStore.getState().error).toBeNull()
      expect(queued).toHaveLength(1)
    } finally {
      onLineSpy.mockRestore()
    }
  })

  it('queues finished session locally when save fails with a network error', async () => {
    const failingRepo: IWorkoutSessionRepository = {
      save: vi.fn().mockRejectedValue(new TypeError('Failed to fetch')),
      review: vi.fn(), editFinished: vi.fn(), delete: vi.fn(), findAwaitingReview: vi.fn(),
      findById: vi.fn(),
      findAll: vi.fn(),
    }
    const queued: unknown[] = []
    const offlineCapableStore = createWorkoutSessionStore(
      {
        startSession: new StartSession(),
        finishSession: new FinishSession(failingRepo),
      },
      mockStorage,
      (s) => queued.push(s)
    )

    offlineCapableStore.getState().startEmpty('Lie-Fi Pull')
    const saved = await offlineCapableStore.getState().finishSession()

    expect(failingRepo.save).toHaveBeenCalledTimes(1)
    expect(saved.title).toBe('Lie-Fi Pull')
    expect(saved.finishedAt).toBeInstanceOf(Date)
    expect(offlineCapableStore.getState().activeSession).toBeNull()
    expect(offlineCapableStore.getState().error).toBeNull()
    expect(queued).toHaveLength(1)
  })

  it('rethrows non-network errors and keeps activeSession', async () => {
    const failingRepo: IWorkoutSessionRepository = {
      save: vi.fn().mockRejectedValue(new Error('Permission denied')),
      review: vi.fn(), editFinished: vi.fn(), delete: vi.fn(), findAwaitingReview: vi.fn(),
      findById: vi.fn(),
      findAll: vi.fn(),
    }
    const queued: unknown[] = []
    const storeWithValidationError = createWorkoutSessionStore(
      {
        startSession: new StartSession(),
        finishSession: new FinishSession(failingRepo),
      },
      mockStorage,
      (s) => queued.push(s)
    )

    storeWithValidationError.getState().startEmpty('Blocked Workout')
    await expect(storeWithValidationError.getState().finishSession()).rejects.toThrow('Permission denied')

    expect(storeWithValidationError.getState().activeSession).not.toBeNull()
    expect(storeWithValidationError.getState().error).toBe('Permission denied')
    expect(queued).toHaveLength(0)
  })

  describe('remove and replace mid-workout (P29.1)', () => {
    const routine: Routine = {
      id: 'r-push',
      name: 'Push',
      exercises: [
        { exerciseId: 'bench', exerciseName: 'Bench Press', orderIndex: 0, sets: 2, repsMin: 8, supersetGroup: 1 },
        { exerciseId: 'fly', exerciseName: 'Cable Fly', orderIndex: 1, sets: 2, repsMin: 12, supersetGroup: 1 },
        { exerciseId: 'dips', exerciseName: 'Dips', orderIndex: 2, sets: 3, repsMin: 10 },
      ],
    }
    const routineCopy = JSON.parse(JSON.stringify(routine))

    it('removes and replaces in the workout, never in the routine, and saves the result', async () => {
      store.getState().startFromRoutine(routine)
      store.getState().removeExercise('fly')
      store.getState().replaceExercise('dips', { id: 'pushdown', name: 'Triceps Pushdown' })
      const exercises = store.getState().activeSession!.exercises
      expect(exercises.map((e) => [e.exerciseId, e.orderIndex, e.supersetGroup ?? null])).toEqual([
        ['bench', 0, null],
        ['pushdown', 1, null],
      ])
      expect(exercises[1]!.sets).toHaveLength(3)
      expect(routine).toEqual(routineCopy)

      const saved = await store.getState().finishSession()
      expect(mockRepo.save).toHaveBeenCalledTimes(1)
      expect(saved.exercises.map((e) => e.exerciseId)).toEqual(['bench', 'pushdown'])
    })

    it('a replaced exercise takes last time\'s numbers for the new exercise', () => {
      store.getState().startFromRoutine(routine)
      store.getState().replaceExercise('dips', { id: 'pushdown', name: 'Triceps Pushdown' })
      store.getState().applyPrefill([
        {
          id: 'old', title: 'Old', startedAt: '2026-12-01T10:00:00Z', finishedAt: '2026-12-01T11:00:00Z',
          exercises: [{ exerciseId: 'pushdown', orderIndex: 0, sets: [{ setNumber: 1, weightKg: 35, reps: 12, isCompleted: true }] }],
        },
      ])
      const set1 = store.getState().activeSession!.exercises[2]!.sets[0]!
      expect(set1).toMatchObject({ weightKg: 35, reps: 12, prefilled: true, isCompleted: false })
    })

    it('queues the changed workout when offline', async () => {
      const queued: { exercises: { exerciseId: string }[] }[] = []
      const offline = createWorkoutSessionStore(
        { startSession: new StartSession(), finishSession: new FinishSession(mockRepo) },
        mockStorage,
        (s) => queued.push(s)
      )
      const onLineSpy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
      try {
        offline.getState().startFromRoutine(routine)
        offline.getState().removeExercise('bench')
        await offline.getState().finishSession()
        expect(queued[0]!.exercises.map((e) => e.exerciseId)).toEqual(['fly', 'dips'])
      } finally {
        onLineSpy.mockRestore()
      }
    })
  })
})
