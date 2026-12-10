import type { SessionExercise, SessionSet, SetType } from './WorkoutSession'

/** A change to one set while logging or editing a workout */
export interface SetUpdateData {
  weightKg?: number
  reps?: number
  rpe?: number | null
  setType?: SetType
}

/*
 * The set-editing rules shared by the live workout and editing a finished one (P24.5).
 * Exercises are addressed by exerciseId and sets by setNumber, as the workout card does.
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
                }
          ),
        }
  )
}

export function toggleSetLoggedIn(exercises: SessionExercise[], exerciseId: string, setNumber: number): SessionExercise[] {
  return exercises.map((ex) =>
    ex.exerciseId !== exerciseId
      ? ex
      : { ...ex, sets: ex.sets.map((s) => (s.setNumber === setNumber ? { ...s, isCompleted: !s.isCompleted } : s)) }
  )
}

/** Adds a set copying the last one's weight and reps (10 reps when there's none), not logged yet */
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
      isCompleted: false,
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
