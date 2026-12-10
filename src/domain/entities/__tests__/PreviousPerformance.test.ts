import { describe, it, expect } from 'vitest'
import { prefillFromHistory, previousExerciseSets } from '../PreviousPerformance'
import { normalizeSetForSave, type SessionExercise, type SessionSet, type WorkoutSession } from '../WorkoutSession'
import { toggleSetLoggedIn, updateSetIn } from '../SessionSets'
import { StartSession } from '../../usecases/StartSession'

const done = (setNumber: number, weightKg: number, reps: number, extra: Partial<SessionSet> = {}): SessionSet => ({
  setNumber,
  weightKg,
  reps,
  isCompleted: true,
  ...extra,
})
const session = (id: string, startedAt: string, exercises: SessionExercise[], finished = true): WorkoutSession => ({
  id,
  title: id,
  startedAt,
  finishedAt: finished ? startedAt : null,
  exercises,
})

const lastWeek = session('last', '2026-12-03T10:00:00Z', [
  { exerciseId: 'squat', orderIndex: 0, sets: [done(1, 100, 5), done(2, 102.5, 4)] },
  { exerciseId: 'plank', orderIndex: 1, sets: [done(1, 10, 0, { durationSeconds: 50 })] },
])
const older = session('older', '2026-11-26T10:00:00Z', [{ exerciseId: 'squat', orderIndex: 0, sets: [done(1, 90, 5), done(2, 90, 5), done(3, 90, 5)] }])

/** A routine started today: squat 3 × 5, plank 1 × 45 s, as StartSession builds it */
const today = () =>
  new StartSession().execute({
    routine: {
      id: 'r',
      name: 'Legs',
      exercises: [
        { exerciseId: 'squat', orderIndex: 0, sets: 3, repsMin: 5 },
        { exerciseId: 'plank', orderIndex: 1, sets: 1, repsMin: 1, targetSeconds: 45 },
      ],
    },
  })

describe('prefilling a workout from last time (P27.4)', () => {
  it('starts every set as a suggestion', () => {
    expect(today().exercises.flatMap((e) => e.sets).every((s) => s.prefilled && !s.isCompleted)).toBe(true)
  })

  it('takes weight and reps from the same set number last time, and keeps the target where there was none', () => {
    const workout = today()
    const [squat, plank] = prefillFromHistory(workout.exercises, [older, lastWeek], workout.id)
    expect(squat?.sets.map((s) => [s.weightKg, s.reps, s.prefilled])).toEqual([
      [100, 5, true],
      [102.5, 4, true],
      [0, 5, true], // no set 3 last week: the routine's 5 reps, no weight
    ])
    // A timed exercise takes last time's seconds (and weight)
    expect(plank?.sets[0]).toMatchObject({ weightKg: 10, reps: 0, durationSeconds: 50, prefilled: true })
  })

  it('never touches what the athlete typed or confirmed, so it is safe to run again', () => {
    const workout = today()
    let exercises = updateSetIn(workout.exercises, 'squat', 1, { weightKg: 80 })
    exercises = toggleSetLoggedIn(exercises, 'squat', 2)
    const filled = prefillFromHistory(exercises, [lastWeek], workout.id)
    expect(filled[0]?.sets.map((s) => [s.weightKg, s.reps, s.prefilled ?? false, s.isCompleted])).toEqual([
      [80, 5, false, false],
      [0, 5, false, true], // confirmed as it was: its values are the athlete's now
      [0, 5, true, false],
    ])
    // Nothing left to fill: the same array comes back, so the store skips the update
    const once = prefillFromHistory(workout.exercises, [lastWeek], workout.id)
    expect(prefillFromHistory(once, [lastWeek], workout.id)).toBe(once)
  })

  it('leaves a workout alone with no history, and ignores the workout itself and unfinished ones', () => {
    const workout = today()
    expect(prefillFromHistory(workout.exercises, [], workout.id)).toBe(workout.exercises)
    const itself = session(workout.id, '2026-12-10T10:00:00Z', [{ exerciseId: 'squat', orderIndex: 0, sets: [done(1, 500, 1)] }])
    const unfinished = session('open', '2026-12-09T10:00:00Z', [{ exerciseId: 'squat', orderIndex: 0, sets: [done(1, 400, 1)] }], false)
    expect(previousExerciseSets([itself, unfinished, lastWeek], 'squat', workout.id).get(1)?.weightKg).toBe(100)
  })

  it("takes only the weight from a previous set of the other kind", () => {
    const repsPlank = session('reps', '2026-12-05T10:00:00Z', [{ exerciseId: 'plank', orderIndex: 0, sets: [done(1, 20, 12)] }])
    const workout = today()
    const plank = prefillFromHistory(workout.exercises, [repsPlank], workout.id)[1]
    expect(plank?.sets[0]).toMatchObject({ weightKg: 20, reps: 0, durationSeconds: 45 })
  })

  it('confirming logs the suggestion unchanged and the flag is never saved', () => {
    const workout = today()
    const filled = prefillFromHistory(workout.exercises, [lastWeek], workout.id)
    const confirmed = toggleSetLoggedIn(filled, 'squat', 1)[0]!.sets[0]!
    expect(confirmed).toMatchObject({ weightKg: 100, reps: 5, isCompleted: true, prefilled: false })
    // Un-ticking keeps the values as the athlete's own, not a suggestion again
    expect(toggleSetLoggedIn(toggleSetLoggedIn(filled, 'squat', 1), 'squat', 1)[0]!.sets[0]!.prefilled).toBe(false)
    expect(normalizeSetForSave(filled[0]!.sets[0]!)).not.toHaveProperty('prefilled')
  })
})
