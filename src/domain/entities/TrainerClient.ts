export type TrainerClientStatus = 'pending' | 'active' | 'archived'

/** A link between a trainer and a client (N:M — a client can have several trainers). */
export interface TrainerClient {
  id: string
  trainerId: string
  trainerName: string | null
  trainerEmail: string | null
  /** Null until the invite is accepted */
  clientId: string | null
  clientName: string | null
  clientEmail: string | null
  inviteEmail: string | null
  inviteCode: string
  status: TrainerClientStatus
  createdAt?: string | Date
  updatedAt?: string | Date
}
