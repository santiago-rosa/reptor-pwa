/** How a set was performed (P24.1). Stored as session_sets.set_type. */
export type SetType = 'normal' | 'warmup' | 'failure' | 'drop'

export const SET_TYPES: readonly SetType[] = ['normal', 'warmup', 'failure', 'drop']

export interface SessionSet {
  id?: string
  sessionExerciseId?: string
  setNumber: number
  weightKg: number
  reps: number
  rpe?: number | null
  /** Absent means 'normal': sessions saved or queued before P24.1 have no type */
  setType?: SetType
  isCompleted: boolean
}

export interface SessionExercise {
  id?: string
  sessionId?: string
  exerciseId: string
  exerciseName?: string
  orderIndex: number
  sets: SessionSet[]
  /** Rep target from the routine template, if started from one */
  repTargetMin?: number | null
  repTargetMax?: number | null
  /** The routine's coaching cue for this exercise, copied at start (device only, not saved) */
  routineNotes?: string | null
  /** Superset this exercise belongs to (P24.2); null or absent = standalone */
  supersetGroup?: number | null
  /** The athlete's own note on this exercise (P24.3); saved, unlike routineNotes */
  athleteNotes?: string | null
}

export interface WorkoutSession {
  id: string
  title: string
  routineId?: string | null
  userId?: string | null
  startedAt: string | Date
  finishedAt?: string | Date | null
  /** The routine's coaching notes, copied at start (device only, not saved) */
  routineNotes?: string | null
  exercises: SessionExercise[]
  /** A coach's written feedback on the finished workout (P20.2) */
  trainerFeedback?: string | null
  /** When a coach marked it reviewed (P20.2) */
  reviewedAt?: string | Date | null
  /** The coach who last reviewed or gave feedback */
  reviewedBy?: string | null
  /** That coach's display name, when visible */
  reviewerName?: string
  /** The athlete's "How did you feel?" rating (P24.4): 1 = awful … 5 = great; null = not rated */
  feeling?: SessionFeeling | null
  /** The athlete's short note with the rating (P24.4) */
  feelingNote?: string | null
  /** When the athlete last edited it after finishing (P24.5); set by the database */
  editedAt?: string | Date | null
  createdAt?: string | Date
  updatedAt?: string | Date
}

/** A coach's review of one workout (P20.2) */
export interface SessionReview {
  trainerFeedback: string | null
  reviewedAt: string | null
  reviewedBy: string | null
}

/** Longest coach feedback on a workout; the database enforces the same cap (P20.2) */
export const SESSION_FEEDBACK_MAX = 2000

/** Longest athlete note on a workout exercise; the database enforces the same cap (P24.3) */
export const ATHLETE_NOTES_MAX = 2000

/**
 * Cleans an athlete note for saving: trimmed, blank = none, and cut to ATHLETE_NOTES_MAX.
 * Never throws: a workout (maybe queued offline for days) must not fail to save over a note.
 */
export function normalizeAthleteNotes(notes: string | null | undefined): string | null {
  const trimmed = notes?.trim() ?? ''
  return trimmed ? trimmed.slice(0, ATHLETE_NOTES_MAX) : null
}

/** "How did you feel?" (P24.4): 1 = awful … 5 = great. Stored as workout_sessions.feeling. */
export type SessionFeeling = 1 | 2 | 3 | 4 | 5

export const SESSION_FEELINGS: readonly SessionFeeling[] = [1, 2, 3, 4, 5]

/** Longest workout title when editing a finished workout; the database enforces the same cap (P24.5) */
export const SESSION_TITLE_MAX = 200

/** Longest note with the rating; the database enforces the same cap (P24.4) */
export const FEELING_NOTE_MAX = 500

/** A rating as saved: an integer 1-5, anything else means not rated. Never throws (offline queue). */
export function normalizeFeeling(feeling: unknown): SessionFeeling | null {
  return typeof feeling === 'number' && (SESSION_FEELINGS as readonly number[]).includes(feeling)
    ? (feeling as SessionFeeling)
    : null
}

/** The note as saved: trimmed, blank = none, cut to FEELING_NOTE_MAX. Never throws. */
export function normalizeFeelingNote(note: string | null | undefined): string | null {
  const trimmed = note?.trim() ?? ''
  return trimmed ? trimmed.slice(0, FEELING_NOTE_MAX) : null
}

/** A set's type, treating a missing or unknown value as 'normal' (older sessions, other clients) */
export function setTypeOf(set: Pick<SessionSet, 'setType'>): SetType {
  return set.setType && SET_TYPES.includes(set.setType) ? set.setType : 'normal'
}

/**
 * Whether a set counts toward volume and progress maxima: completed and not a warm-up.
 * get_trainer_client_stats() applies the same rule on the server (P24.1).
 */
export function isWorkingSet(set: Pick<SessionSet, 'isCompleted' | 'setType'>): boolean {
  return set.isCompleted && setTypeOf(set) !== 'warmup'
}

/** Σ weight × reps of the working sets (completed, no warm-ups) */
export function workingVolume(sets: readonly SessionSet[]): number {
  let total = 0
  for (const set of sets) if (isWorkingSet(set)) total += (set.weightKg ?? 0) * (set.reps ?? 0)
  return total
}
