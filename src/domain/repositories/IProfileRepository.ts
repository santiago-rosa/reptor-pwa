import type { CoachAccessStatus } from '../entities/CoachAccess'
import type { UserProfile } from '../entities/UserProfile'

export interface UpdateProfileInput {
  fullName: string
}

export interface IProfileRepository {
  /** Profile of the authenticated user, or null if none exists yet */
  getCurrentProfile(): Promise<UserProfile | null>
  updateProfile(input: UpdateProfileInput): Promise<UserProfile>
  /** The caller's coach access (P35.1). Trainer Mode is granted by the admin, never set directly. */
  getCoachAccess(): Promise<CoachAccessStatus>
  /** Asks for Trainer Mode; returns the new state */
  requestCoachAccess(): Promise<CoachAccessStatus>
}
