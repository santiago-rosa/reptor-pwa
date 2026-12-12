import type { SessionFeeling } from './WorkoutSession'

/** How far back the coach's "needs your feedback" list looks (P30.2). Older workouts drop off. */
export const PENDING_REVIEW_DAYS = 14

/**
 * A client's finished workout that no coach has marked reviewed yet (P30.2). A light summary for
 * the coach's list; the full workout is opened on its session page.
 */
export interface PendingReview {
  sessionId: string
  clientId: string
  title: string | null
  startedAt: string | Date
  feeling?: SessionFeeling | null
}
