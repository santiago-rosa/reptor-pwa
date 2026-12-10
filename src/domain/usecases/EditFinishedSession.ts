import {
  normalizeAthleteNotes,
  normalizeFeeling,
  normalizeFeelingNote,
  normalizeSetForSave,
  setTypeOf,
  SESSION_TITLE_MAX,
  type WorkoutSession,
} from '../entities/WorkoutSession'
import type { EditFinishedSessionInput, IWorkoutSessionRepository } from '../repositories/IWorkoutSessionRepository'

/**
 * The athlete corrects a finished workout from history (P24.5): title, "How did you feel?", and
 * per exercise the note and the sets. Throws a readable error for anything the database would
 * refuse, so the user can fix it before saving. Saving is all or nothing.
 */
export class EditFinishedSession {
  private readonly repository: IWorkoutSessionRepository

  constructor(repository: IWorkoutSessionRepository) {
    this.repository = repository
  }

  async execute(session: WorkoutSession): Promise<WorkoutSession> {
    return this.repository.editFinished(toEditInput(session))
  }
}

export function toEditInput(session: WorkoutSession): EditFinishedSessionInput {
  if (!session.id) throw new Error('Session ID is required')
  if (!session.finishedAt) throw new Error('Only finished workouts can be edited')

  const title = session.title?.trim() ?? ''
  if (!title) throw new Error('The workout needs a title')
  if (title.length > SESSION_TITLE_MAX) throw new Error(`The title can be at most ${SESSION_TITLE_MAX} characters`)

  const exercises = session.exercises.map((ex) => {
    const name = ex.exerciseName || 'Exercise'
    if (!ex.id) throw new Error(`${name} hasn't been saved yet`)
    if (ex.sets.length === 0) throw new Error(`${name} needs at least one set`)
    const sets = ex.sets.map((set, i) => {
      if (!Number.isFinite(set.weightKg) || set.weightKg < 0) throw new Error(`${name}, set ${i + 1}: weight must be zero or more`)
      if (!Number.isInteger(set.reps) || set.reps < 0) throw new Error(`${name}, set ${i + 1}: reps must be a whole number, zero or more`)
      if (set.rpe != null && !(set.rpe >= 1 && set.rpe <= 10)) throw new Error(`${name}, set ${i + 1}: RPE must be between 1 and 10`)
      return normalizeSetForSave({ ...set, setNumber: i + 1, rpe: set.rpe ?? null, setType: setTypeOf(set), id: set.id ?? crypto.randomUUID() })
    })
    return { id: ex.id, athleteNotes: normalizeAthleteNotes(ex.athleteNotes), sets }
  })

  return {
    sessionId: session.id,
    title,
    feeling: normalizeFeeling(session.feeling),
    feelingNote: normalizeFeelingNote(session.feelingNote),
    exercises,
  }
}
