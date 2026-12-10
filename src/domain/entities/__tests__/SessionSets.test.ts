import { describe, it, expect } from 'vitest'
import { addSetTo, removeLastSetFrom, toggleSetLoggedIn, updateNotesIn, updateSetIn } from '../SessionSets'
import type { SessionExercise } from '../WorkoutSession'

const exercises: SessionExercise[] = [
  { id: 'se-a', exerciseId: 'squat', orderIndex: 0, sets: [{ id: 's1', setNumber: 1, weightKg: 100, reps: 5, isCompleted: true }] },
  { id: 'se-b', exerciseId: 'curl', orderIndex: 1, sets: [{ id: 's2', setNumber: 1, weightKg: 10, reps: 12, isCompleted: false }] },
]

describe('set editing rules shared by the workout and editing history (P24.5)', () => {
  it('updates one set, clamping weight and reps at zero, and keeps the type unless given', () => {
    const next = updateSetIn(exercises, 'squat', 1, { weightKg: -5, reps: 6, rpe: 8 })
    expect(next[0]!.sets[0]).toMatchObject({ weightKg: 0, reps: 6, rpe: 8 })
    expect(next[0]!.sets[0]!.setType).toBeUndefined()
    expect(updateSetIn(exercises, 'squat', 1, { setType: 'failure' })[0]!.sets[0]!.setType).toBe('failure')
    expect(next[1]).toBe(exercises[1])
  })

  it('toggles a set as logged', () => {
    expect(toggleSetLoggedIn(exercises, 'curl', 1)[1]!.sets[0]!.isCompleted).toBe(true)
  })

  it('adds a set copying the last one, not logged, with the given id', () => {
    const next = addSetTo(exercises, 'squat', 'new-id')
    expect(next[0]!.sets[1]).toEqual({ id: 'new-id', sessionExerciseId: 'se-a', setNumber: 2, weightKg: 100, reps: 5, isCompleted: false, prefilled: true })
  })

  it('removes the last set but always keeps one', () => {
    const two = addSetTo(exercises, 'squat', 'x')
    expect(removeLastSetFrom(two, 'squat')[0]!.sets).toHaveLength(1)
    expect(removeLastSetFrom(exercises, 'squat')[0]!.sets).toHaveLength(1)
  })

  it("sets an exercise's note", () => {
    expect(updateNotesIn(exercises, 'curl', 'Elbow ok')[1]!.athleteNotes).toBe('Elbow ok')
  })
})
