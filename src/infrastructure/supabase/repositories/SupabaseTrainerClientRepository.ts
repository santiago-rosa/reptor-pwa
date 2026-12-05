import type { SupabaseClient } from '@supabase/supabase-js'
import type { TrainerClient } from '@/domain/entities/TrainerClient'
import type { TrainerInvite, TrainerInviteLookup } from '@/domain/entities/TrainerInvite'
import type { AcceptInviteInput, ITrainerClientRepository } from '@/domain/repositories/ITrainerClientRepository'
import type { ClientActivityStats } from '@/domain/entities/ClientActivityStats'
import type { ClientStatsRow, InviteLookupRow, PendingInviteRow, TrainerClientRow } from '../types/TrainerClientRow'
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

  async getClientStats(): Promise<ClientActivityStats[]> {
    const { data, error } = await this.client.rpc('get_trainer_client_stats')
    if (error) {
      throw new Error(`Failed to fetch client stats: ${error.message}`)
    }
    return ((data ?? []) as ClientStatsRow[]).map((row) => ({
      clientId: row.client_id,
      lastWorkoutAt: row.last_workout_at ?? null,
      workoutsLast7Days: row.workouts_last_7_days ?? 0,
      volumeLast7Days: Number(row.volume_last_7_days ?? 0) || 0,
      plansCount: row.plans_count ?? 0,
    }))
  }

  async inviteClient(email: string | null): Promise<TrainerClient> {
    const { data, error } = await this.client.rpc('create_trainer_invite', { p_email: email })
    if (error || !data) {
      throw new Error(error?.message ?? 'Failed to create invite')
    }
    return this.toDomain(data as TrainerClientRow)
  }

  async getPendingInvitesForClient(): Promise<TrainerInvite[]> {
    const { data, error } = await this.client.rpc('get_my_pending_trainer_invites')
    if (error) {
      throw new Error(`Failed to fetch invites: ${error.message}`)
    }
    return ((data ?? []) as PendingInviteRow[]).map((row) => ({
      id: row.id,
      trainerId: row.trainer_id,
      trainerName: row.trainer_name ?? null,
      trainerEmail: row.trainer_email ?? null,
      createdAt: row.created_at ?? undefined,
    }))
  }

  async getInviteByCode(code: string): Promise<TrainerInviteLookup | null> {
    const { data, error } = await this.client.rpc('get_trainer_invite_by_code', { p_code: code })
    if (error) {
      throw new Error(`Failed to look up invite: ${error.message}`)
    }
    const row = ((data ?? []) as InviteLookupRow[])[0]
    if (!row) return null
    return {
      id: row.id,
      trainerId: row.trainer_id,
      trainerName: row.trainer_name ?? null,
      trainerEmail: row.trainer_email ?? null,
      status: row.status,
      requiresEmail: row.requires_email,
      emailMatches: row.email_matches,
      isOwnInvite: row.is_own_invite,
    }
  }

  async acceptInvite(input: AcceptInviteInput): Promise<TrainerClient> {
    const params = 'code' in input ? { p_code: input.code } : { p_invite_id: input.inviteId }
    const { data, error } = await this.client.rpc('accept_trainer_invite', params)
    if (error || !data) {
      throw new Error(error?.message ?? 'Failed to accept invite')
    }
    return this.toDomain(data as TrainerClientRow)
  }

  async declineInvite(inviteId: string): Promise<void> {
    const { error } = await this.client.rpc('decline_trainer_invite', { p_invite_id: inviteId })
    if (error) {
      throw new Error(error.message)
    }
  }

  async archiveLink(linkId: string): Promise<TrainerClient> {
    const { data, error } = await this.client.rpc('archive_trainer_link', { p_link_id: linkId })
    if (error || !data) {
      throw new Error(error?.message ?? 'Failed to archive link')
    }
    return this.toDomain(data as TrainerClientRow)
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
      endedAt: row.ended_at ?? null,
      createdAt: row.created_at ?? undefined,
      updatedAt: row.updated_at ?? undefined,
    }
  }
}
