import type { TrainerClient } from '../entities/TrainerClient'
import type { ITrainerClientRepository } from '../repositories/ITrainerClientRepository'

export class GetMyTrainers {
  private readonly trainerClientRepository: ITrainerClientRepository

  constructor(trainerClientRepository: ITrainerClientRepository) {
    this.trainerClientRepository = trainerClientRepository
  }

  async execute(): Promise<TrainerClient[]> {
    return this.trainerClientRepository.getTrainersForClient()
  }
}
