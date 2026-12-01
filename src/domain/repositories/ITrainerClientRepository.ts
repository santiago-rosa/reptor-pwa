import type { TrainerClient } from '../entities/TrainerClient'

/**
 * Read side of trainer ↔ client links. Write operations (invite, accept,
 * decline, archive) arrive in P17.2 together with their database RPCs.
 */
export interface ITrainerClientRepository {
  /** Links where the authenticated user is the trainer (all statuses) */
  getClientsForTrainer(): Promise<TrainerClient[]>
  /** Links where the authenticated user is the client (all statuses) */
  getTrainersForClient(): Promise<TrainerClient[]>
}
