import type { GymStatus } from '../entities/Organization'
import type { IAdminRepository } from '../repositories/IAdminRepository'

/** An account's gym permission and owned gym, for the admin (P36.1) */
export class GetGymStatus {
  private readonly repo: IAdminRepository

  constructor(repo: IAdminRepository) {
    this.repo = repo
  }

  execute(userId: string): Promise<GymStatus> {
    if (!userId) throw new Error('User ID is required')
    return this.repo.getGymStatus(userId)
  }
}
