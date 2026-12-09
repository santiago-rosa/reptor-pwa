export interface RoutineExercise {
  id?: string
  routineId?: string
  exerciseId: string
  exerciseName?: string
  orderIndex: number
  sets: number
  repsMin: number
  repsMax?: number | null
  /** Coaching cue for this exercise (P20.1), shown while logging it */
  notes?: string | null
  /** Superset this exercise belongs to (P24.2); null = standalone. See normalizeSupersetGroups */
  supersetGroup?: number | null
}

export interface Routine {
  id: string
  name: string
  planId?: string | null
  /** Owner of the routine (the athlete/client it belongs to) */
  userId?: string | null
  /** Author of the routine: the owner themselves or one of their trainers */
  createdBy?: string | null
  /** Display name of the author, for trainer badges */
  createdByName?: string | null
  /** A trainer's reusable template (P18.2): hidden from athlete libraries, cloned to clients */
  isTemplate?: boolean
  /** Coaching notes for the whole routine (P20.1), shown at the top of the workout */
  notes?: string | null
  exercises: RoutineExercise[]
  createdAt?: string | Date
  updatedAt?: string | Date
}

/** Longest coaching note on a routine or exercise; the database enforces the same cap (P20.1) */
export const ROUTINE_NOTES_MAX = 2000

/** Trim a note; blank means no note. Throws when it's longer than ROUTINE_NOTES_MAX. */
export function normalizeRoutineNotes(notes: string | null | undefined): string | null {
  const trimmed = notes?.trim() ?? ''
  if (trimmed.length > ROUTINE_NOTES_MAX) {
    throw new Error(`Notes can be at most ${ROUTINE_NOTES_MAX} characters`)
  }
  return trimmed || null
}
