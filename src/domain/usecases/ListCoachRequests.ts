import type { CoachAccessRequest } from '../entities/CoachAccess'
import type { IAdminRepository } from '../repositories/IAdminRepository'

/** Pending coach access requests, oldest first (P35.1). Admin only: the database refuses anyone else. */
export class ListCoachRequests {
  private readonly repo: IAdminRepository

  constructor(repo: IAdminRepository) {
    this.repo = repo
  }

  execute(): Promise<CoachAccessRequest[]> {
    return this.repo.listCoachRequests()
  }
}
