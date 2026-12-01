import type { UserProfile } from '../entities/UserProfile'
import type { IProfileRepository, UpdateProfileInput } from '../repositories/IProfileRepository'

export const MAX_FULL_NAME_LENGTH = 100

export class UpdateProfile {
  private readonly profileRepository: IProfileRepository

  constructor(profileRepository: IProfileRepository) {
    this.profileRepository = profileRepository
  }

  async execute(input: UpdateProfileInput): Promise<UserProfile> {
    const fullName = input.fullName.trim()
    if (!fullName) {
      throw new Error('Name cannot be empty')
    }
    if (fullName.length > MAX_FULL_NAME_LENGTH) {
      throw new Error(`Name cannot exceed ${MAX_FULL_NAME_LENGTH} characters`)
    }
    return this.profileRepository.updateProfile({ fullName })
  }
}
