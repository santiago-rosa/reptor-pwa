import { type SessionExercise, type SessionSet, type SetType } from './WorkoutSession'

/** A change to one set while logging or editing a workout */
export interface SetUpdateData {
  weightKg?: number
  reps?: number
  rpe?: number | null
  setType?: SetType
  /** Seconds done, for a timed set (P27.3) */
  durationSeconds?: number
}

/*
 * The set-editing rules shared by the live workout and editing a finished one (P24.5).
 * Exercises are addressed by exerciseId and sets by setNumber, as the workout card does.
 * Typing in a set or confirming it makes its values the athlete's own: `prefilled` goes (P27.4).
 */

export function updateSetIn(exercises: SessionExercise[], exerciseId: string, setNumber: number, data: SetUpdateData): SessionExercise[] {
  return exercises.map((ex) =>
    ex.exerciseId !== exerciseId
      ? ex
      : {
          ...ex,
          sets: ex.sets.map((s) =>
            s.setNumber !== setNumber
              ? s
              : {
                  ...s,
                  weightKg: data.weightKg !== undefined ? Math.max(0, data.weightKg) : s.weightKg,
                  reps: data.reps !== undefined ? Math.max(0, data.reps) : s.reps,
                  rpe: data.rpe !== undefined ? data.rpe : s.rpe,
                  ...(data.setType !== undefined ? { setType: data.setType } : {}),
                  ...(data.durationSeconds !== undefined ? { durationSeconds: Math.max(0, Math.round(data.durationSeconds)) } : {}),
                  ...(s.prefilled ? { prefilled: false } : {}),
                }
          ),
        }
  )
}

export function toggleSetLoggedIn(exercises: SessionExercise[], exerciseId: string, setNumber: number): SessionExercise[] {
  return exercises.map((ex) =>
    ex.exerciseId !== exerciseId
      ? ex
      : {
          ...ex,
          sets: ex.sets.map((s) =>
            s.setNumber !== setNumber
              ? s
              : { ...s, isCompleted: !s.isCompleted, ...(s.prefilled && !s.isCompleted ? { prefilled: false } : {}) }
          ),
        }
  )
}

/** Adds a set copying the last one's weight and reps or seconds (10 reps when there's none), not logged yet */
export function addSetTo(exercises: SessionExercise[], exerciseId: string, newId: string): SessionExercise[] {
  return exercises.map((ex) => {
    if (ex.exerciseId !== exerciseId) return ex
    const lastSet = ex.sets[ex.sets.length - 1]
    const newSet: SessionSet = {
      id: newId,
      sessionExerciseId: ex.id,
      setNumber: ex.sets.length + 1,
      weightKg: lastSet ? lastSet.weightKg : 0,
      reps: lastSet ? lastSet.reps : 10,
      ...(lastSet?.durationSeconds != null ? { durationSeconds: lastSet.durationSeconds } : {}),
      isCompleted: false,
      // A copy of the set above is a suggestion too, until the athlete types or confirms
      prefilled: true,
    }
    return { ...ex, sets: [...ex.sets, newSet] }
  })
}

/** Removes the last set; an exercise always keeps at least one */
export function removeLastSetFrom(exercises: SessionExercise[], exerciseId: string): SessionExercise[] {
  return exercises.map((ex) => (ex.exerciseId !== exerciseId || ex.sets.length <= 1 ? ex : { ...ex, sets: ex.sets.slice(0, -1) }))
}

export function updateNotesIn(exercises: SessionExercise[], exerciseId: string, notes: string): SessionExercise[] {
  return exercises.map((ex) => (ex.exerciseId === exerciseId ? { ...ex, athleteNotes: notes } : ex))
}

/** Seconds a set switched to time starts with, when the exercise has no timed target */
export const DEFAULT_TIMED_SECONDS = 30

/**
 * Switches an exercise between reps and time (P27.3, ad-hoc workouts). To time: each set gets
 * the exercise's target (or 30 s) and reps 0. To reps: seconds are dropped and reps come back
 * (10 where there were none). Logged sets are switched too: the athlete asked for it.
 */
export function setExerciseTimedIn(exercises: SessionExercise[], exerciseId: string, timed: boolean): SessionExercise[] {
  return exercises.map((ex) => {
    if (ex.exerciseId !== exerciseId) return ex
    const sets = ex.sets.map((s): SessionSet => {
      if (timed) return { ...s, reps: 0, durationSeconds: s.durationSeconds ?? ex.targetSeconds ?? DEFAULT_TIMED_SECONDS }
      const { durationSeconds: _dropped, ...rest } = s
      return { ...rest, reps: s.reps > 0 ? s.reps : 10 }
    })
    return { ...ex, targetSeconds: timed ? ex.targetSeconds ?? null : null, sets }
  })
}
