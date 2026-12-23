/**
 * Coach invite links (P35.2): the admin creates a single-use link for a coach they recruited, and
 * whoever opens it signed in gets Trainer Mode. A link is `open` until it's used, revoked or expires.
 */
export type CoachInviteStatus = 'open' | 'used' | 'expired' | 'revoked'

export const COACH_INVITE_STATUSES: readonly CoachInviteStatus[] = ['open', 'used', 'expired', 'revoked']

/** Links expire this many days after they're created (set by the database) */
export const COACH_INVITE_DAYS = 14
/** The admin's note on who a link is for, never shown to the invitee */
export const COACH_INVITE_LABEL_MAX = 80

/** A link as the admin sees it */
export interface CoachInvite {
  id: string
  code: string
  label: string | null
  status: CoachInviteStatus
  createdAt: string
  expiresAt: string
  /** When it was used, revoked or expired; null while open */
  closedAt: string | null
  usedBy: { id: string; email: string | null; fullName: string | null } | null
}

/** What a link means for the person who opened it */
export interface CoachInviteLookup {
  status: CoachInviteStatus
  /** The caller is the one who used it */
  usedByMe: boolean
  /** The caller already has Trainer Mode, so the link isn't needed (and isn't used up) */
  alreadyCoach: boolean
  /** The admin turned the caller's coach access off (P33.5); the link can't override that */
  coachAccessRevoked: boolean
}
