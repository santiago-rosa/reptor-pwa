import type { SessionFeeling, SessionReview, SessionSet, WorkoutSession } from '../entities/WorkoutSession'
import type { PendingReview } from '../entities/PendingReview'

export interface ReviewSessionInput {
  sessionId: string
  /** Blank or null clears it */
  feedback: string | null
  /** true marks it reviewed (keeping the first review time), false unmarks it */
  reviewed: boolean
}

/** A cleaned edit of a finished workout (P24.5); see EditFinishedSession */
export interface EditFinishedSessionInput {
  sessionId: string
  title: string
  feeling: SessionFeeling | null
  feelingNote: string | null
  /** Each listed exercise's sets become exactly these, in order. Unlisted exercises stay as they are. */
  exercises: { id: string; athleteNotes: string | null; sets: SessionSet[] }[]
}

/**
 * Reads accept an optional `targetUserId` so a trainer can view a linked
 * client's history (defaults to the authenticated user). Writes are always
 * owner-only, except a coach's review, which only touches the review fields.
 */
export interface IWorkoutSessionRepository {
  save(session: WorkoutSession): Promise<WorkoutSession>
  findById(id: string, targetUserId?: string): Promise<WorkoutSession | null>
  findAll(targetUserId?: string): Promise<WorkoutSession[]>
  /** An active coach reviews a client's finished workout (P20.2); the database checks the link */
  review(input: ReviewSessionInput): Promise<SessionReview>
  /** The owner edits a finished workout in one step, all or nothing (P24.5); returns it re-read */
  editFinished(input: EditFinishedSessionInput): Promise<WorkoutSession>
  /** Coach: these clients' finished, unreviewed workouts started since `since` (P30.2), in one query */
  findAwaitingReview(clientIds: string[], since: Date): Promise<PendingReview[]>
  /** The owner deletes their workout (P29.4); its exercises, sets and any coach review go with it. A no-op if it's already gone */
  delete(id: string): Promise<void>
}
