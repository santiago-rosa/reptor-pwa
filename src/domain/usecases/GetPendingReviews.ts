import type { TrainerClient } from '../entities/TrainerClient'
import { PENDING_REVIEW_DAYS, type PendingReview } from '../entities/PendingReview'
import type { IWorkoutSessionRepository } from '../repositories/IWorkoutSessionRepository'

const time = (d: string | Date) => new Date(d).getTime()

/**
 * The coach's "needs your feedback" list (P30.2): finished workouts from their *active* clients,
 * started in the last PENDING_REVIEW_DAYS days, that aren't marked reviewed. Newest first.
 * Takes the roster the coach already has, so it's one query whatever the number of clients.
 * A workout has one review slot (ADR 28), so one reviewed by a co-coach isn't pending any more.
 */
export class GetPendingReviews {
  private readonly repo: IWorkoutSessionRepository

  constructor(repo: IWorkoutSessionRepository) {
    this.repo = repo
  }

  async execute(clients: TrainerClient[], now = new Date()): Promise<PendingReview[]> {
    const clientIds = clients.filter((c) => c.status === 'active' && c.clientId).map((c) => c.clientId as string)
    return this.forAthletes(clientIds, now)
  }

  /**
   * The same list for athletes given by id, e.g. a gym's current members (P36.7a). The caller
   * passes only current members: RLS also lets an ex-coach read history from before a leave.
   */
  async forAthletes(athleteIds: string[], now = new Date()): Promise<PendingReview[]> {
    const clientIds = [...new Set(athleteIds.filter(Boolean))]
    if (clientIds.length === 0) return []
    const since = new Date(now.getTime() - PENDING_REVIEW_DAYS * 86_400_000)
    const pending = await this.repo.findAwaitingReview(clientIds, since)
    return [...pending].sort((a, b) => time(b.startedAt) - time(a.startedAt))
  }
}
