import type { TrainerClient } from '../entities/TrainerClient'
import type { ClientActivityStats } from '../entities/ClientActivityStats'
import type { TrainerInvite, TrainerInviteLookup } from '../entities/TrainerInvite'

export type AcceptInviteInput = { inviteId: string } | { code: string }

/**
 * Trainer ↔ client links. All writes go through database functions that
 * enforce who may perform each action.
 */
export interface ITrainerClientRepository {
  /** Links where the authenticated user is the trainer (all statuses) */
  getClientsForTrainer(): Promise<TrainerClient[]>
  /** Links where the authenticated user is the client (all statuses) */
  getTrainersForClient(): Promise<TrainerClient[]>
  /** Trainer: activity summary for each active client */
  getClientStats(): Promise<ClientActivityStats[]>
  /** Trainer: create an invite for an email, or a shareable link when email is null */
  inviteClient(email: string | null): Promise<TrainerClient>
  /** Client: pending invites sent to the user's confirmed email */
  getPendingInvitesForClient(): Promise<TrainerInvite[]>
  /** Client: resolve an invite code, or null when invalid/expired */
  getInviteByCode(code: string): Promise<TrainerInviteLookup | null>
  acceptInvite(input: AcceptInviteInput): Promise<TrainerClient>
  declineInvite(inviteId: string): Promise<void>
  /** Either side ends a link (or a trainer cancels a pending invite) */
  archiveLink(linkId: string): Promise<TrainerClient>
}
