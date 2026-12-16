import type { IAdminRepository } from '../repositories/IAdminRepository'

/**
 * The admin turns an account's Trainer Mode on or off (P33.5). Off pauses every coach-side access
 * (the database enforces it); the clients keep their data and the coach's plans; on restores it.
 */
export class SetTrainerMode {
  private readonly repo: IAdminRepository

  constructor(repo: IAdminRepository) {
    this.repo = repo
  }

  execute(userId: string, on: boolean): Promise<boolean> {
    if (!userId) throw new Error('User ID is required')
    return this.repo.setTrainerMode(userId, on)
  }
}
