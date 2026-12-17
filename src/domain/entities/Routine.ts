import { AppError } from '../errors'

export interface RoutineExercise {
  id?: string
  routineId?: string
  exerciseId: string
  exerciseName?: string
  /** The catalog's Spanish name (P25.1); absent for custom exercises */
  exerciseNameEs?: string
  orderIndex: number
  sets: number
  repsMin: number
  repsMax?: number | null
  /** Coaching cue for this exercise (P20.1), shown while logging it */
  notes?: string | null
  /** Superset this exercise belongs to (P24.2); null = standalone. See normalizeSupersetGroups */
  supersetGroup?: number | null
  /**
   * Timed exercise (P27.3): the target in seconds; null or absent = a reps exercise. When set,
   * repsMin is a placeholder (TIMED_PLACEHOLDER_REPS) so apps from before P27.3 still work.
   */
  targetSeconds?: number | null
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
  /** The gym this is a gym plan of (P36.4a); absent on personal items */
  orgId?: string | null
  /** The gym's name, for the athlete's gym badge; null once the member has left the gym */
  orgName?: string | null
  /** Coaching notes for the whole routine (P20.1), shown at the top of the workout */
  notes?: string | null
  exercises: RoutineExercise[]
  createdAt?: string | Date
  updatedAt?: string | Date
}

/** Longest coaching note on a routine or exercise; the database enforces the same cap (P20.1) */
export const ROUTINE_NOTES_MAX = 2000

/** Longest timed target or logged duration, in seconds; the database enforces the same bounds (P27.3) */
export const DURATION_SECONDS_MAX = 86400

/** The rep target written for a timed exercise, for apps that don't know about seconds */
export const TIMED_PLACEHOLDER_REPS = 1

/** A whole number of seconds within 0..DURATION_SECONDS_MAX, or null when it isn't a number */
export function normalizeSeconds(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  return Math.min(DURATION_SECONDS_MAX, Math.max(0, Math.round(value)))
}

/**
 * A routine exercise's target as saved (P27.3): with a timed target of 1 s or more, the reps
 * become the placeholder; otherwise targetSeconds is null and the reps stay as they are.
 */
export function normalizeExerciseTarget<T extends { repsMin: number; repsMax?: number | null; targetSeconds?: number | null }>(ex: T): T {
  const seconds = normalizeSeconds(ex.targetSeconds)
  if (seconds === null || seconds < 1) return { ...ex, targetSeconds: null }
  return { ...ex, targetSeconds: seconds, repsMin: TIMED_PLACEHOLDER_REPS, repsMax: null }
}

/** Trim a note; blank means no note. Throws when it's longer than ROUTINE_NOTES_MAX. */
export function normalizeRoutineNotes(notes: string | null | undefined): string | null {
  const trimmed = notes?.trim() ?? ''
  if (trimmed.length > ROUTINE_NOTES_MAX) {
    throw new AppError('notesTooLong', `Notes can be at most ${ROUTINE_NOTES_MAX} characters`, { max: ROUTINE_NOTES_MAX })
  }
  return trimmed || null
}
