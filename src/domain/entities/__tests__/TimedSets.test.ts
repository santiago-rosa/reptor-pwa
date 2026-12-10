import { describe, it, expect, vi } from 'vitest'
import { normalizeExerciseTarget, normalizeSeconds } from '../Routine'
import {
  formatDuration,
  isTimedExercise,
  normalizeSetForSave,
  workingVolume,
  type SessionExercise,
  type SessionSet,
} from '../WorkoutSession'
import { addSetTo, setExerciseTimedIn, updateSetIn } from '../SessionSets'
import { StartSession } from '../../usecases/StartSession'
import { FinishSession } from '../../usecases/FinishSession'
import type { IWorkoutSessionRepository } from '../../repositories/IWorkoutSessionRepository'

const set = (over: Partial<SessionSet>): SessionSet => ({ setNumber: 1, weightKg: 0, reps: 0, isCompleted: true, ...over })

describe('timed targets on a routine exercise (P27.3)', () => {
  it('writes the placeholder reps for a timed target and clears a non-positive one', () => {
    expect(normalizeExerciseTarget({ repsMin: 8, repsMax: 12, targetSeconds: 30 })).toEqual({ repsMin: 1, repsMax: null, targetSeconds: 30 })
    expect(normalizeExerciseTarget({ repsMin: 8, repsMax: 12, targetSeconds: 0 })).toEqual({ repsMin: 8, repsMax: 12, targetSeconds: null })
    expect(normalizeExerciseTarget({ repsMin: 8 })).toEqual({ repsMin: 8, targetSeconds: null })
  })

  it('rounds seconds and keeps them within 0..a day', () => {
    expect(normalizeSeconds(29.6)).toBe(30)
    expect(normalizeSeconds(-5)).toBe(0)
    expect(normalizeSeconds(100000)).toBe(86400)
    expect(normalizeSeconds('30')).toBeNull()
    expect(normalizeExerciseTarget({ repsMin: 8, targetSeconds: 999999 }).targetSeconds).toBe(86400)
  })
})

describe('timed sets (P27.3)', () => {
  it('never add volume, even with weight on them', () => {
    expect(workingVolume([set({ weightKg: 100, reps: 5 }), set({ weightKg: 20, reps: 3, durationSeconds: 60 })])).toBe(500)
  })

  it('save with whole seconds and reps 0, and a reps set saves unchanged', () => {
    expect(normalizeSetForSave(set({ reps: 7, durationSeconds: 44.7 }))).toMatchObject({ reps: 0, durationSeconds: 45 })
    const reps = set({ weightKg: 60, reps: 10 })
    expect(normalizeSetForSave(reps)).toEqual(reps)
  })

  it('format as seconds, minutes or hours', () => {
    expect(formatDuration(45)).toBe('45 s')
    expect(formatDuration(90)).toBe('1:30')
    expect(formatDuration(3605)).toBe('1:00:05')
  })

  it('make an exercise timed through its target or its sets', () => {
    expect(isTimedExercise({ targetSeconds: 30, sets: [] })).toBe(true)
    expect(isTimedExercise({ targetSeconds: null, sets: [set({ durationSeconds: 20 })] })).toBe(true)
    expect(isTimedExercise({ sets: [set({ reps: 8 })] })).toBe(false)
  })
})

describe('editing timed sets (P27.3)', () => {
  const plank: SessionExercise = { exerciseId: 'plank', orderIndex: 0, targetSeconds: 45, sets: [set({ durationSeconds: 45, isCompleted: false })] }
  const curl: SessionExercise = { exerciseId: 'curl', orderIndex: 1, sets: [set({ weightKg: 12, reps: 10, isCompleted: false })] }

  it('updates the seconds of a set and copies them into an added set', () => {
    const updated = updateSetIn([plank], 'plank', 1, { durationSeconds: 50.4 })
    expect(updated[0]?.sets[0]?.durationSeconds).toBe(50)
    const added = addSetTo(updated, 'plank', 'new')
    expect(added[0]?.sets[1]).toMatchObject({ id: 'new', setNumber: 2, durationSeconds: 50, reps: 0, isCompleted: false })
    expect(addSetTo([curl], 'curl', 'n')[0]?.sets[1]?.durationSeconds).toBeUndefined()
  })

  it('switches an ad-hoc exercise to time and back', () => {
    const timed = setExerciseTimedIn([curl], 'curl', true)
    expect(timed[0]?.sets[0]).toMatchObject({ reps: 0, durationSeconds: 30, weightKg: 12 })
    const back = setExerciseTimedIn(timed, 'curl', false)
    expect(back[0]?.sets[0]).toMatchObject({ reps: 10, weightKg: 12 })
    expect(back[0]?.sets[0]).not.toHaveProperty('durationSeconds')
    expect(back[0]?.targetSeconds).toBeNull()
    // The routine's target wins over the 30 s default
    expect(setExerciseTimedIn([{ ...plank, sets: [set({ reps: 5 })] }], 'plank', true)[0]?.sets[0]?.durationSeconds).toBe(45)
  })
})

describe('starting and finishing a timed workout (P27.3)', () => {
  it('starts timed sets at the target seconds, with no rep target', () => {
    const session = new StartSession().execute({
      routine: {
        id: 'r',
        name: 'Core',
        exercises: [
          { exerciseId: 'plank', orderIndex: 0, sets: 2, repsMin: 1, targetSeconds: 40 },
          { exerciseId: 'curl', orderIndex: 1, sets: 1, repsMin: 10, repsMax: 12 },
        ],
      },
    })
    const [plank, curl] = session.exercises
    expect(plank).toMatchObject({ targetSeconds: 40, repTargetMin: null, repTargetMax: null })
    expect(plank?.sets.map((s) => [s.reps, s.durationSeconds])).toEqual([[0, 40], [0, 40]])
    expect(curl).toMatchObject({ targetSeconds: null, repTargetMin: 10, repTargetMax: 12 })
    expect(curl?.sets[0]).not.toHaveProperty('durationSeconds')
  })

  it('saves timed sets normalized', async () => {
    const save = vi.fn().mockImplementation(async (s) => s)
    const saved = await new FinishSession({ save } as unknown as IWorkoutSessionRepository).execute({
      id: 's',
      title: 'Core',
      startedAt: new Date(),
      exercises: [{ exerciseId: 'plank', orderIndex: 0, sets: [set({ reps: 4, durationSeconds: 30.2 })] }],
    })
    expect(saved.exercises[0]?.sets[0]).toMatchObject({ reps: 0, durationSeconds: 30 })
  })
})
