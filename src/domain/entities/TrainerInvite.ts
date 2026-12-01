import type { TrainerClientStatus } from './TrainerClient'

/** A pending invite addressed to the current user's email. */
export interface TrainerInvite {
  id: string
  trainerId: string
  trainerName: string | null
  trainerEmail: string | null
  createdAt?: string | Date
}

/** What an invite code resolves to, from the invitee's point of view. */
export interface TrainerInviteLookup {
  id: string
  trainerId: string
  trainerName: string | null
  trainerEmail: string | null
  /** 'active' means the current user already accepted it */
  status: TrainerClientStatus
  /** The invite was sent to a specific email address */
  requiresEmail: boolean
  /** The current user's confirmed email is the one invited */
  emailMatches: boolean
  /** The current user created this invite */
  isOwnInvite: boolean
}
