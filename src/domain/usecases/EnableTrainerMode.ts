import type { UserProfile } from '../entities/UserProfile'
import type { IProfileRepository } from '../repositories/IProfileRepository'

export class EnableTrainerMode {
  private readonly profileRepository: IProfileRepository

  constructor(profileRepository: IProfileRepository) {
    this.profileRepository = profileRepository
  }

  async execute(): Promise<UserProfile> {
    return this.profileRepository.enableTrainerMode()
  }
}
