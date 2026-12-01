import type { TrainerClient } from '../entities/TrainerClient'
import type { ITrainerClientRepository } from '../repositories/ITrainerClientRepository'

export class ArchiveTrainerLink {
  private readonly repo: ITrainerClientRepository

  constructor(repo: ITrainerClientRepository) {
    this.repo = repo
  }

  async execute(linkId: string): Promise<TrainerClient> {
    if (!linkId) throw new Error('Link ID is required')
    return this.repo.archiveLink(linkId)
  }
}
