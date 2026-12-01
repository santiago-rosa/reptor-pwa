import type { ClientActivityStats } from '../entities/ClientActivityStats'
import type { ITrainerClientRepository } from '../repositories/ITrainerClientRepository'

export class GetClientStats {
  private readonly repo: ITrainerClientRepository

  constructor(repo: ITrainerClientRepository) {
    this.repo = repo
  }

  async execute(): Promise<ClientActivityStats[]> {
    return this.repo.getClientStats()
  }
}
