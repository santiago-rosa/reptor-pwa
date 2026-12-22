import type { IAdminRepository } from '../repositories/IAdminRepository'

/** The admin turns an open coach invite link off (P35.2) */
export class RevokeCoachInvite {
  private readonly repo: IAdminRepository

  constructor(repo: IAdminRepository) {
    this.repo = repo
  }

  execute(inviteId: string): Promise<void> {
    if (!inviteId) throw new Error('Invite ID is required')
    return this.repo.revokeCoachInvite(inviteId)
  }
}
