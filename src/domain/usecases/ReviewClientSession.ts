import { SESSION_FEEDBACK_MAX, type SessionReview } from '../entities/WorkoutSession'
import type { IWorkoutSessionRepository, ReviewSessionInput } from '../repositories/IWorkoutSessionRepository'
import { AppError } from '@/domain/errors'

/**
 * A coach leaves feedback on a client's finished workout and/or marks it reviewed (P20.2).
 * Only the review fields change; the database lets only an active coach of the owner do it.
 */
export class ReviewClientSession {
  private readonly workoutSessionRepository: IWorkoutSessionRepository

  constructor(workoutSessionRepository: IWorkoutSessionRepository) {
    this.workoutSessionRepository = workoutSessionRepository
  }

  async execute(input: ReviewSessionInput): Promise<SessionReview> {
    if (!input.sessionId.trim()) {
      throw new Error('Workout session ID is required')
    }
    const feedback = input.feedback?.trim() || null
    if (feedback && feedback.length > SESSION_FEEDBACK_MAX) {
      throw new AppError('feedbackTooLong', `Feedback can be at most ${SESSION_FEEDBACK_MAX} characters`, { max: SESSION_FEEDBACK_MAX })
    }
    return this.workoutSessionRepository.review({ sessionId: input.sessionId.trim(), feedback, reviewed: input.reviewed })
  }
}
