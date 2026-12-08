import type { SessionReview, WorkoutSession } from '../entities/WorkoutSession'

export interface ReviewSessionInput {
  sessionId: string
  /** Blank or null clears it */
  feedback: string | null
  /** true marks it reviewed (keeping the first review time), false unmarks it */
  reviewed: boolean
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
}
