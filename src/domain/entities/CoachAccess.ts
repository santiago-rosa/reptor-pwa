/**
 * Coach access (P35.1): Trainer Mode is granted, not self-served. An athlete asks, the admin
 * approves or declines. `approved` means Trainer Mode is on, however it got there.
 */
/** `revoked`: the admin turned Trainer Mode off (P33.5); asking again isn't offered */
export type CoachAccessStatus = 'none' | 'pending' | 'approved' | 'declined' | 'revoked'

export const COACH_ACCESS_STATUSES: readonly CoachAccessStatus[] = ['none', 'pending', 'approved', 'declined', 'revoked']

/** A pending request, as the admin sees it */
export interface CoachAccessRequest {
  userId: string
  email: string
  fullName: string | null
  requestedAt: string
}
