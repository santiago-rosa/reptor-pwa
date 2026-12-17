import type { IOrganizationRepository } from '../repositories/IOrganizationRepository'

/** The owner turns a link off (P36.2) */
export class RevokeGymInvite {
  private readonly repo: IOrganizationRepository

  constructor(repo: IOrganizationRepository) {
    this.repo = repo
  }

  execute(inviteId: string): Promise<void> {
    if (!inviteId) throw new Error('Invite ID is required')
    return this.repo.revokeInvite(inviteId)
  }
}
