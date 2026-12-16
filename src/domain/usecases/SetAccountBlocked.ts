import type { IAdminRepository } from '../repositories/IAdminRepository'

/** The admin blocks (no sign-in) or unblocks an account (P33.5). Admins can't be blocked. */
export class SetAccountBlocked {
  private readonly repo: IAdminRepository

  constructor(repo: IAdminRepository) {
    this.repo = repo
  }

  execute(userId: string, blocked: boolean): Promise<boolean> {
    if (!userId) throw new Error('User ID is required')
    return this.repo.setAccountBlocked(userId, blocked)
  }
}
