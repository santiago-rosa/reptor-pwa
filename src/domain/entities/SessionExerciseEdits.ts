import type { SessionExercise, SessionSet } from './WorkoutSession'
import { normalizeSupersetGroups } from './Superset'

/**
 * Changing what's in a live workout (P29.1): remove an exercise, or swap it for another in place.
 * Pure: the store calls these, and they never touch the routine the workout started from.
 * Exercises are keyed by `exerciseId`, which is unique within a workout.
 */

/** Whether any set of the exercise is logged (the athlete is asked before losing it) */
export const hasLoggedSets = (exercise: Pick<SessionExercise, 'sets'>): boolean => exercise.sets.some((s) => s.isCompleted)

/** Order follows the list again, and supersets are settled: a superset left with one member dissolves. */
function settle(exercises: SessionExercise[]): SessionExercise[] {
  return normalizeSupersetGroups(exercises.map((e, index) => ({ ...e, orderIndex: index })))
}

/** Removes the exercise. A superset left with a single member is dissolved. */
export function removeExerciseFrom(exercises: SessionExercise[], exerciseId: string): SessionExercise[] {
  if (!exercises.some((e) => e.exerciseId === exerciseId)) return exercises
  return settle(exercises.filter((e) => e.exerciseId !== exerciseId))
}

export interface ReplacementExercise {
  id: string
  name: string
  nameEs?: string
}

/**
 * Swaps the exercise for `replacement` in the same position and superset, keeping the slot's
 * target (reps or time) and its number of sets. The sets start over as unlogged suggestions, so
 * last time's numbers for the new exercise fill them (P27.4). Nothing that belonged to the old
 * exercise is kept: its logged sets, the athlete's note and the coach's cue for it.
 * No change when the exercise isn't there, or the replacement is already in the workout.
 */
export function replaceExerciseIn(
  exercises: SessionExercise[],
  exerciseId: string,
  replacement: ReplacementExercise,
  newId: () => string
): SessionExercise[] {
  const index = exercises.findIndex((e) => e.exerciseId === exerciseId)
  if (index < 0 || replacement.id === exerciseId) return exercises
  if (exercises.some((e) => e.exerciseId === replacement.id)) return exercises
  const old = exercises[index]!
  const sessionExerciseId = newId()
  const sets: SessionSet[] = old.sets.map((s) => ({
    id: newId(),
    sessionExerciseId,
    setNumber: s.setNumber,
    weightKg: 0,
    reps: s.reps,
    ...(s.setType ? { setType: s.setType } : {}),
    ...(s.durationSeconds != null ? { durationSeconds: s.durationSeconds } : {}),
    isCompleted: false,
    prefilled: true,
  }))
  const swapped: SessionExercise = {
    id: sessionExerciseId,
    ...(old.sessionId ? { sessionId: old.sessionId } : {}),
    exerciseId: replacement.id,
    exerciseName: replacement.name,
    ...(replacement.nameEs ? { exerciseNameEs: replacement.nameEs } : {}),
    orderIndex: old.orderIndex,
    sets,
    ...(old.repTargetMin !== undefined ? { repTargetMin: old.repTargetMin, repTargetMax: old.repTargetMax } : {}),
    ...(old.targetSeconds !== undefined ? { targetSeconds: old.targetSeconds } : {}),
    supersetGroup: old.supersetGroup ?? null,
  }
  return exercises.map((e, i) => (i === index ? swapped : e))
}
