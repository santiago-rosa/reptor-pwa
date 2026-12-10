import { describe, it, expect, beforeEach } from 'vitest'
import { useRoutineDraftStore } from '../routineDraftStore'
import type { Routine } from '@/domain/entities/Routine'

describe('useRoutineDraftStore', () => {
  beforeEach(() => {
    useRoutineDraftStore.getState().reset()
  })

  it('has clean initial state', () => {
    const state = useRoutineDraftStore.getState()
    expect(state.routineId).toBeNull()
    expect(state.name).toBe('')
    expect(state.planId).toBeNull()
    expect(state.exercises).toEqual([])
  })

  it('sets name and planId', () => {
    useRoutineDraftStore.getState().setName('Leg Day')
    useRoutineDraftStore.getState().setPlanId('plan-1')

    const state = useRoutineDraftStore.getState()
    expect(state.name).toBe('Leg Day')
    expect(state.planId).toBe('plan-1')
  })

  it('adds exercises avoiding duplicates and assigns defaults', () => {
    useRoutineDraftStore.getState().addExercises([
      { id: 'ex-1', name: 'Squat' },
      { id: 'ex-2', name: 'Leg Press' },
    ])

    let state = useRoutineDraftStore.getState()
    expect(state.exercises).toHaveLength(2)
    expect(state.exercises[0]!.exerciseName).toBe('Squat')
    expect(state.exercises[0]!.sets).toBe(3)
    expect(state.exercises[0]!.repsMin).toBe(8)
    expect(state.exercises[0]!.repsMax).toBe(12)

    // Try adding duplicate
    useRoutineDraftStore.getState().addExercises([
      { id: 'ex-1', name: 'Squat' },
      { id: 'ex-3', name: 'Calf Raise' },
    ])

    state = useRoutineDraftStore.getState()
    expect(state.exercises).toHaveLength(3)
    expect(state.exercises.map((e) => e.exerciseId)).toEqual(['ex-1', 'ex-2', 'ex-3'])
  })

  it('removes an exercise and re-indexes orders', () => {
    useRoutineDraftStore.getState().addExercises([
      { id: 'ex-1', name: 'Squat' },
      { id: 'ex-2', name: 'Leg Press' },
      { id: 'ex-3', name: 'Calf Raise' },
    ])

    useRoutineDraftStore.getState().removeExercise('ex-2')

    const state = useRoutineDraftStore.getState()
    expect(state.exercises).toHaveLength(2)
    expect(state.exercises[0]!.exerciseId).toBe('ex-1')
    expect(state.exercises[0]!.order).toBe(0)
    expect(state.exercises[1]!.exerciseId).toBe('ex-3')
    expect(state.exercises[1]!.order).toBe(1)
  })

  it('updates sets clamped between 1 and 10', () => {
    useRoutineDraftStore.getState().addExercises([{ id: 'ex-1', name: 'Bench Press' }])

    useRoutineDraftStore.getState().updateExerciseSets('ex-1', 5)
    expect(useRoutineDraftStore.getState().exercises[0]!.sets).toBe(5)

    // Upper clamp
    useRoutineDraftStore.getState().updateExerciseSets('ex-1', 15)
    expect(useRoutineDraftStore.getState().exercises[0]!.sets).toBe(10)

    // Lower clamp
    useRoutineDraftStore.getState().updateExerciseSets('ex-1', 0)
    expect(useRoutineDraftStore.getState().exercises[0]!.sets).toBe(1)
  })

  it('updates repsMin and repsMax', () => {
    useRoutineDraftStore.getState().addExercises([{ id: 'ex-1', name: 'Bench Press' }])

    useRoutineDraftStore.getState().updateExerciseReps('ex-1', 6, 8)
    const ex = useRoutineDraftStore.getState().exercises[0]!
    expect(ex.repsMin).toBe(6)
    expect(ex.repsMax).toBe(8)
  })

  it('loads from an existing routine and resets cleanly', () => {
    const routine: Routine = {
      id: 'routine-99',
      name: 'Pull Day',
      planId: 'plan-3',
      exercises: [
        {
          exerciseId: 'ex-pullup',
          exerciseName: 'Pull Up',
          orderIndex: 0,
          sets: 4,
          repsMin: 6,
          repsMax: 8,
        },
      ],
    }

    useRoutineDraftStore.getState().loadFromRoutine(routine)

    let state = useRoutineDraftStore.getState()
    expect(state.routineId).toBe('routine-99')
    expect(state.name).toBe('Pull Day')
    expect(state.planId).toBe('plan-3')
    expect(state.exercises).toHaveLength(1)
    expect(state.exercises[0]!.exerciseName).toBe('Pull Up')
    expect(state.exercises[0]!.sets).toBe(4)

    useRoutineDraftStore.getState().reset()
    state = useRoutineDraftStore.getState()
    expect(state.routineId).toBeNull()
    expect(state.name).toBe('')
    expect(state.exercises).toEqual([])
  })
})

describe('routineDraftStore scope', () => {
  beforeEach(() => {
    useRoutineDraftStore.getState().reset()
  })

  it('keeps an in-progress new draft for the same scope (returning from the picker)', () => {
    const s = useRoutineDraftStore.getState()
    s.startNewDraft('client-1')
    useRoutineDraftStore.getState().setName('Push')
    useRoutineDraftStore.getState().startNewDraft('client-1')
    expect(useRoutineDraftStore.getState().name).toBe('Push')
  })

  it("starts clean when switching between the athlete's and a client's draft", () => {
    useRoutineDraftStore.getState().setName('My own routine')
    useRoutineDraftStore.getState().startNewDraft('client-1', { planId: 'p-1' })
    let st = useRoutineDraftStore.getState()
    expect(st).toMatchObject({ name: '', scope: 'client-1', planId: 'p-1', routineId: null })

    useRoutineDraftStore.getState().setName('For client')
    useRoutineDraftStore.getState().startNewDraft(null)
    st = useRoutineDraftStore.getState()
    expect(st).toMatchObject({ name: '', scope: null })
  })

  it('discards a half-finished edit when starting a new routine', () => {
    useRoutineDraftStore.getState().loadFromRoutine({ id: 'r-1', name: 'Old', exercises: [] }, 'client-1')
    expect(useRoutineDraftStore.getState().scope).toBe('client-1')
    useRoutineDraftStore.getState().startNewDraft('client-1')
    expect(useRoutineDraftStore.getState()).toMatchObject({ routineId: null, name: '' })
  })
})

describe('routine draft notes (P20.1)', () => {
  it('loads, edits and clears routine notes and exercise cues', async () => {
    const { useRoutineDraftStore, draftExercisesToInput } = await import('../routineDraftStore')
    const store = useRoutineDraftStore
    store.getState().loadFromRoutine({
      id: 'r-1',
      name: 'Heavy',
      notes: 'Rest 2 min',
      exercises: [{ exerciseId: 'e-1', exerciseName: 'Squat', orderIndex: 0, sets: 3, repsMin: 5, notes: 'Brace' }],
    })
    expect(store.getState().notes).toBe('Rest 2 min')
    expect(store.getState().exercises[0]!.notes).toBe('Brace')

    store.getState().setNotes('Rest 3 min')
    store.getState().updateExerciseNotes('e-1', 'Brace hard')
    store.getState().addExercises([{ id: 'e-2', name: 'Lunge' }])
    expect(draftExercisesToInput(store.getState().exercises)).toEqual([
      { exerciseId: 'e-1', orderIndex: 0, sets: 3, repsMin: 5, repsMax: null, notes: 'Brace hard', supersetGroup: null, targetSeconds: null },
      { exerciseId: 'e-2', orderIndex: 1, sets: 3, repsMin: 8, repsMax: 12, notes: '', supersetGroup: null, targetSeconds: null },
    ])

    store.getState().startNewDraft(null)
    expect(store.getState().notes).toBe('')
  })
})

describe('routine draft supersets (P24.2)', () => {
  it('keeps a routine\'s grouping through load and save', async () => {
    const { useRoutineDraftStore, draftExercisesToInput } = await import('../routineDraftStore')
    useRoutineDraftStore.getState().loadFromRoutine({
      id: 'r-1',
      name: 'Upper',
      exercises: [
        { exerciseId: 'bench', exerciseName: 'Bench', orderIndex: 0, sets: 3, repsMin: 8, supersetGroup: 1 },
        { exerciseId: 'row', exerciseName: 'Row', orderIndex: 1, sets: 3, repsMin: 8, supersetGroup: 1 },
        { exerciseId: 'curl', exerciseName: 'Curl', orderIndex: 2, sets: 3, repsMin: 12 },
      ],
    })
    expect(draftExercisesToInput(useRoutineDraftStore.getState().exercises).map((e) => e.supersetGroup)).toEqual([1, 1, null])
    useRoutineDraftStore.getState().reset()
  })
})
