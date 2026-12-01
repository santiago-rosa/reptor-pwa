import type { SupabaseClient } from '@supabase/supabase-js'
import type { TrainerClient } from '@/domain/entities/TrainerClient'
import type { ITrainerClientRepository } from '@/domain/repositories/ITrainerClientRepository'
import type { TrainerClientRow } from '../types/TrainerClientRow'
import { getCurrentUserId } from '../currentUser'

export const TRAINER_CLIENT_SELECT =
  '*, trainer:profiles!trainer_clients_trainer_id_fkey(full_name, email), client:profiles!trainer_clients_client_id_fkey(full_name, email)'

export class SupabaseTrainerClientRepository implements ITrainerClientRepository {
  private readonly client: SupabaseClient

  constructor(client: SupabaseClient) {
    this.client = client
  }

  async getClientsForTrainer(): Promise<TrainerClient[]> {
    return this.findBy('trainer_id', 'clients')
  }

  async getTrainersForClient(): Promise<TrainerClient[]> {
    return this.findBy('client_id', 'trainers')
  }

  private async findBy(column: 'trainer_id' | 'client_id', label: string): Promise<TrainerClient[]> {
    const userId = await getCurrentUserId(this.client)
    const { data, error } = await this.client
      .from('trainer_clients')
      .select(TRAINER_CLIENT_SELECT)
      .eq(column, userId)
      .order('created_at', { ascending: false })

    if (error) {
      throw new Error(`Failed to fetch ${label}: ${error.message}`)
    }
    return ((data ?? []) as TrainerClientRow[]).map((row) => this.toDomain(row))
  }

  private toDomain(row: TrainerClientRow): TrainerClient {
    return {
      id: row.id,
      trainerId: row.trainer_id,
      trainerName: row.trainer?.full_name ?? null,
      trainerEmail: row.trainer?.email ?? null,
      clientId: row.client_id ?? null,
      clientName: row.client?.full_name ?? null,
      clientEmail: row.client?.email ?? null,
      inviteEmail: row.invite_email ?? null,
      inviteCode: row.invite_code,
      status: row.status,
      createdAt: row.created_at ?? undefined,
      updatedAt: row.updated_at ?? undefined,
    }
  }
}
