import type { CoachAccessStatus } from '../entities/CoachAccess'
import type { CoachInviteLookup } from '../entities/CoachInvite'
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
  /** What a coach invite link means for the caller (P35.2); null for an unknown code */
  lookupCoachInvite(code: string): Promise<CoachInviteLookup | null>
  /** Uses a coach invite link: Trainer Mode on. Refused for a used, expired or revoked link. */
  acceptCoachInvite(code: string): Promise<CoachAccessStatus>
}
