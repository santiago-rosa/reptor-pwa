export interface SessionSet {
  id?: string
  sessionExerciseId?: string
  setNumber: number
  weightKg: number
  reps: number
  rpe?: number | null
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
