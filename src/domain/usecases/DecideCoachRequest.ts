import type { CoachAccessStatus } from '../entities/CoachAccess'
import type { IAdminRepository } from '../repositories/IAdminRepository'

/** The admin approves (Trainer Mode on) or declines a pending request (P35.1) */
export class DecideCoachRequest {
  private readonly repo: IAdminRepository

  constructor(repo: IAdminRepository) {
    this.repo = repo
  }

  execute(userId: string, approve: boolean): Promise<CoachAccessStatus> {
    if (!userId) throw new Error('User ID is required')
    return this.repo.decideCoachRequest(userId, approve)
  }
}
