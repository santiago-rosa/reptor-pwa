import type { CoachSubscription } from '../entities/CoachSubscription'
import type { IAdminRepository } from '../repositories/IAdminRepository'

/** Every coach's payment record, for the admin (P33.4). Refused by the database for anyone else. */
export class ListCoachSubscriptions {
  private readonly repo: IAdminRepository

  constructor(repo: IAdminRepository) {
    this.repo = repo
  }

  async execute(): Promise<CoachSubscription[]> {
    return this.repo.listSubscriptions()
  }
}
