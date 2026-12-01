import type { TrainerInvite } from '../entities/TrainerInvite'
import type { ITrainerClientRepository } from '../repositories/ITrainerClientRepository'

export class GetPendingTrainerInvites {
  private readonly repo: ITrainerClientRepository

  constructor(repo: ITrainerClientRepository) {
    this.repo = repo
  }

  async execute(): Promise<TrainerInvite[]> {
    return this.repo.getPendingInvitesForClient()
  }
}
