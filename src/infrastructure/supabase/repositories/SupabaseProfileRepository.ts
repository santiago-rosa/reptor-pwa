import type { SupabaseClient } from '@supabase/supabase-js'
import { COACH_ACCESS_STATUSES, type CoachAccessStatus } from '@/domain/entities/CoachAccess'
import type { UserProfile } from '@/domain/entities/UserProfile'
import type { IProfileRepository, UpdateProfileInput } from '@/domain/repositories/IProfileRepository'
import type { ProfileRow } from '../types/ProfileRow'
import { getCurrentUserId } from '../currentUser'

export class SupabaseProfileRepository implements IProfileRepository {
  private readonly client: SupabaseClient

  constructor(client: SupabaseClient) {
    this.client = client
  }

  async getCurrentProfile(): Promise<UserProfile | null> {
    const userId = await getCurrentUserId(this.client)
    const { data, error } = await this.client
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle()

    if (error) {
      throw new Error(`Failed to fetch profile: ${error.message}`)
    }
    if (!data) return null
    return this.toDomain(data as ProfileRow)
  }

  async updateProfile(input: UpdateProfileInput): Promise<UserProfile> {
    return this.patch({ full_name: input.fullName }, 'update profile')
  }

  async getCoachAccess(): Promise<CoachAccessStatus> {
    return this.coachAccessRpc('my_coach_access', 'check coach access')
  }

  async requestCoachAccess(): Promise<CoachAccessStatus> {
    return this.coachAccessRpc('request_coach_access', 'request coach access')
  }

  /** Trainer Mode is granted by the database (P35.1): the app never writes is_trainer */
  private async coachAccessRpc(fn: string, action: string): Promise<CoachAccessStatus> {
    const { data, error } = await this.client.rpc(fn)
    if (error) {
      throw new Error(`Failed to ${action}: ${error.message}`)
    }
    if (!COACH_ACCESS_STATUSES.includes(data as CoachAccessStatus)) {
      throw new Error(`Failed to ${action}: unexpected answer ${String(data)}`)
    }
    return data as CoachAccessStatus
  }

  private async patch(values: Partial<Pick<ProfileRow, 'full_name'>>, action: string): Promise<UserProfile> {
    const userId = await getCurrentUserId(this.client)
    const { data, error } = await this.client
      .from('profiles')
      .update(values)
      .eq('id', userId)
      .select('*')
      .single()

    if (error || !data) {
      throw new Error(`Failed to ${action}: ${error?.message ?? 'Unknown error'}`)
    }
    return this.toDomain(data as ProfileRow)
  }

  private toDomain(row: ProfileRow): UserProfile {
    return {
      id: row.id,
      email: row.email,
      fullName: row.full_name ?? null,
      isTrainer: row.is_trainer,
      createdAt: row.created_at ?? undefined,
      updatedAt: row.updated_at ?? undefined,
    }
  }
}
