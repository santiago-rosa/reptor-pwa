import type { UserProfile } from '../entities/UserProfile'

export interface UpdateProfileInput {
  fullName: string
}

export interface IProfileRepository {
  /** Profile of the authenticated user, or null if none exists yet */
  getCurrentProfile(): Promise<UserProfile | null>
  updateProfile(input: UpdateProfileInput): Promise<UserProfile>
  enableTrainerMode(): Promise<UserProfile>
}
