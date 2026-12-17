import type { IAdminRepository } from '../repositories/IAdminRepository'

/** The admin allows (or stops) an account to create a gym (P36.1). Stopping keeps a gym it already owns. */
export class SetGymCreator {
  private readonly repo: IAdminRepository

  constructor(repo: IAdminRepository) {
    this.repo = repo
  }

  execute(userId: string, allowed: boolean): Promise<boolean> {
    if (!userId) throw new Error('User ID is required')
    return this.repo.setGymCreator(userId, allowed)
  }
}
