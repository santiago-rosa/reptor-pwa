import type { AdminCoach } from '../entities/AdminCoach'
import type { AdminCoachClient, AdminCoachProfile } from '../entities/AdminCoachDetail'
import type { AdminOverview } from '../entities/AdminOverview'
import type { CoachAccessRequest, CoachAccessStatus } from '../entities/CoachAccess'
import type { GymStatus } from '../entities/Organization'
import type { CoachSubscription, SetCoachSubscriptionInput } from '../entities/CoachSubscription'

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
  /** Allows or stops an account from creating a gym (P36.1) */
  setGymCreator(userId: string, allowed: boolean): Promise<boolean>
  /** An account's gym permission and owned gym (P36.1) */
  getGymStatus(userId: string): Promise<GymStatus>
  /** Pending coach access requests, oldest first (P35.1) */
  listCoachRequests(): Promise<CoachAccessRequest[]>
  /** Approves (Trainer Mode on) or declines a pending request; returns the new status */
  decideCoachRequest(userId: string, approve: boolean): Promise<CoachAccessStatus>
}
