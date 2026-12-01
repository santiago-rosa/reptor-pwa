import type { ITrainerClientRepository } from '../repositories/ITrainerClientRepository'

export class DeclineTrainerInvite {
  private readonly repo: ITrainerClientRepository

  constructor(repo: ITrainerClientRepository) {
    this.repo = repo
  }

  async execute(inviteId: string): Promise<void> {
    if (!inviteId) throw new Error('Invite ID is required')
    return this.repo.declineInvite(inviteId)
  }
}
