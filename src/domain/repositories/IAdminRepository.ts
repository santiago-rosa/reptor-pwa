import type { AdminCoach } from '../entities/AdminCoach'
import type { AdminCoachClient, AdminCoachProfile } from '../entities/AdminCoachDetail'
import type { AdminOverview } from '../entities/AdminOverview'
import type { CoachAccessRequest, CoachAccessStatus } from '../entities/CoachAccess'
import type { AdminOrganization, CreateOrganizationInput, Organization } from '../entities/Organization'
import type { CoachSubscription, SetCoachSubscriptionInput } from '../entities/CoachSubscription'
import type { CoachInvite } from '../entities/CoachInvite'
import type { LinkTreeRow } from '../entities/LinkTree'

/**
 * Admin mode (Epic 33). The database decides who is an admin (`app_admins`, seeded by SQL only)
 * and every admin read refuses anyone else; the app only asks.
 */
export interface IAdminRepository {
  /** Whether the signed-in user is an admin */
  isAdmin(): Promise<boolean>
  getOverview(): Promise<AdminOverview>
  /** Every account with Trainer Mode on (P33.2) */
  listCoaches(): Promise<AdminCoach[]>
  /** One coach (P33.3); null when the account doesn't exist */
  getCoach(coachId: string): Promise<AdminCoachProfile | null>
  /** The coach's active clients (P33.3) */
  listCoachClients(coachId: string): Promise<AdminCoachClient[]>
  /** Every coach's payment record (P33.4) */
  listSubscriptions(): Promise<CoachSubscription[]>
  /** Creates or replaces a coach's payment record (P33.4) */
  setSubscription(input: SetCoachSubscriptionInput): Promise<CoachSubscription>
  /** Trainer Mode on or off for an account (P33.5); returns the new state */
  setTrainerMode(userId: string, on: boolean): Promise<boolean>
  /** Blocks (no sign-in, sessions ended) or unblocks an account (P33.5); returns the new state */
  setAccountBlocked(userId: string, blocked: boolean): Promise<boolean>
  /** Every gym with its owner and head counts, newest first (P36.1) */
  listOrganizations(): Promise<AdminOrganization[]>
  /** Creates a gym, linking its owner by email when given (P36.1) */
  createOrganization(input: CreateOrganizationInput): Promise<Organization>
  /** Links or changes a gym's owner by email; the previous owner stays as a coach (P36.1) */
  setOrganizationOwner(orgId: string, ownerEmail: string): Promise<void>
  /** Pending coach access requests, oldest first (P35.1) */
  listCoachRequests(): Promise<CoachAccessRequest[]>
  /** Approves (Trainer Mode on) or declines a pending request; returns the new status */
  decideCoachRequest(userId: string, approve: boolean): Promise<CoachAccessStatus>
  /** A new single-use coach invite link, valid for 14 days (P35.2); the label is the admin's note */
  createCoachInvite(label: string | null): Promise<CoachInvite>
  /** Open links, then links closed in the last 30 days, newest first (P35.2) */
  listCoachInvites(): Promise<CoachInvite[]>
  /** Turns an open link off; revoking twice is harmless (P35.2) */
  revokeCoachInvite(inviteId: string): Promise<void>
  /** Every active link, plus gyms, coaches and athletes with no coach, for the org chart (P39.1) */
  listLinkTree(): Promise<LinkTreeRow[]>
  /** Ends an active coach ↔ client link, as either side would (P39.3) */
  endTrainerLink(linkId: string): Promise<void>
  /** Removes a coach or member from a gym, as the owner would; never the owner (P39.3) */
  removeFromGym(orgId: string, userId: string): Promise<void>
  /** Cancels a pending coach → client invite, as the coach would (P39.3) */
  cancelTrainerInvite(inviteId: string): Promise<void>
}
