import { isTimedExercise, isTimedSet, type SessionExercise, type SessionSet, type WorkoutSession } from './WorkoutSession'

/**
 * The completed sets of the most recent finished session with `exerciseId`, by set number
 * (P15.3). `excludeSessionId` leaves out the workout in progress.
 */
export function previousExerciseSets(
  sessions: readonly WorkoutSession[],
  exerciseId: string,
  excludeSessionId?: string
): Map<number, SessionSet> {
  const result = new Map<number, SessionSet>()
  const newestFirst = [...sessions].sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())

  for (const session of newestFirst) {
    if (excludeSessionId && session.id === excludeSessionId) continue
    if (!session.finishedAt) continue
    const exercise = session.exercises.find((ex) => ex.exerciseId === exerciseId)
    const completed = exercise?.sets.filter((s) => s.isCompleted) ?? []
    if (completed.length === 0) continue
    for (const set of completed) result.set(set.setNumber, set)
    return result
  }
  return result
}

/**
 * The athlete's most recent note on `exerciseId` (P29.2): from the newest finished workout where
 * they left a non-blank note on it, even if a later workout had none. Same history source as the
 * previous sets, so it works offline from cached and queued workouts. Null when there is none.
 */
export function previousExerciseNote(
  sessions: readonly WorkoutSession[],
  exerciseId: string,
  excludeSessionId?: string
): { notes: string; date: Date | string } | null {
  const newestFirst = [...sessions].sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
  for (const session of newestFirst) {
    if (excludeSessionId && session.id === excludeSessionId) continue
    if (!session.finishedAt) continue
    const notes = session.exercises.find((ex) => ex.exerciseId === exerciseId)?.athleteNotes?.trim()
    if (notes) return { notes, date: session.startedAt }
  }
  return null
}

/**
 * What a suggested set becomes from last time's set with the same number (P27.4): its weight,
 * and its reps, or its seconds for a timed exercise. A previous set of the other kind (reps for
 * a timed exercise, or the reverse) only gives its weight. Returns the same set when nothing changes.
 */
function prefillSet(set: SessionSet, previous: SessionSet | undefined, timed: boolean): SessionSet {
  if (!previous) return set
  const next: SessionSet = { ...set, weightKg: previous.weightKg }
  if (timed && isTimedSet(previous)) next.durationSeconds = previous.durationSeconds
  if (!timed && !isTimedSet(previous)) next.reps = previous.reps
  const unchanged = next.weightKg === set.weightKg && next.reps === set.reps && next.durationSeconds === set.durationSeconds
  return unchanged ? set : next
}

/**
 * Fills the workout's suggested sets from last time (P27.4). Only sets still `prefilled` and not
 * done are touched: anything the athlete typed or confirmed is never overwritten, so it is safe to
 * run again whenever history arrives (late fetch, resume, an exercise added mid-workout). A set
 * with no previous one keeps its suggestion: the routine's rep target or seconds, and no weight.
 * Returns the same array when nothing changes, so callers can skip a state update.
 */
export function prefillFromHistory(
  exercises: SessionExercise[],
  history: readonly WorkoutSession[],
  sessionId?: string
): SessionExercise[] {
  let changed = false
  const next = exercises.map((ex) => {
    if (!ex.sets.some((s) => s.prefilled && !s.isCompleted)) return ex
    const previous = previousExerciseSets(history, ex.exerciseId, sessionId)
    if (previous.size === 0) return ex
    const timed = isTimedExercise(ex)
    let exChanged = false
    const sets = ex.sets.map((s) => {
      if (!s.prefilled || s.isCompleted) return s
      const filled = prefillSet(s, previous.get(s.setNumber), timed)
      if (filled !== s) exChanged = true
      return filled
    })
    if (!exChanged) return ex
    changed = true
    return { ...ex, sets }
  })
  return changed ? next : exercises
}
