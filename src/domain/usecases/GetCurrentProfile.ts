import type { UserProfile } from '../entities/UserProfile'
import type { IProfileRepository } from '../repositories/IProfileRepository'

export class GetCurrentProfile {
  private readonly profileRepository: IProfileRepository

  constructor(profileRepository: IProfileRepository) {
    this.profileRepository = profileRepository
  }

  async execute(): Promise<UserProfile | null> {
    return this.profileRepository.getCurrentProfile()
  }
}
