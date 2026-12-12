import type { SupabaseClient } from '@supabase/supabase-js'
import type { AdminCoach } from '@/domain/entities/AdminCoach'
import type { AdminOverview } from '@/domain/entities/AdminOverview'
import type { IAdminRepository } from '@/domain/repositories/IAdminRepository'
import type { AdminCoachRow, AdminOverviewRow } from '../types/AdminRow'

export class SupabaseAdminRepository implements IAdminRepository {
  private readonly client: SupabaseClient

  constructor(client: SupabaseClient) {
    this.client = client
  }

  async isAdmin(): Promise<boolean> {
    const { data, error } = await this.client.rpc('is_app_admin')
    if (error) {
      throw new Error(`Failed to check admin access: ${error.message}`)
    }
    return data === true
  }

  async getOverview(): Promise<AdminOverview> {
    const { data, error } = await this.client.rpc('admin_get_overview')
    if (error) {
      throw new Error(`Failed to fetch the admin overview: ${error.message}`)
    }
    const row = ((data ?? []) as AdminOverviewRow[])[0]
    if (!row) throw new Error('Failed to fetch the admin overview: no data')
    return {
      totalUsers: row.total_users ?? 0,
      totalCoaches: row.total_coaches ?? 0,
      activeLinks: row.active_links ?? 0,
      pendingInvites: row.pending_invites ?? 0,
      signupsLast7Days: row.signups_last_7_days ?? 0,
      workoutsLast7Days: row.workouts_last_7_days ?? 0,
      activeAthletesLast7Days: row.active_athletes_last_7_days ?? 0,
    }
  }

  async listCoaches(): Promise<AdminCoach[]> {
    const { data, error } = await this.client.rpc('admin_list_coaches')
    if (error) {
      throw new Error(`Failed to fetch the coaches: ${error.message}`)
    }
    return ((data ?? []) as AdminCoachRow[]).map((row) => ({
      id: row.coach_id,
      email: row.email,
      fullName: row.full_name,
      signedUpAt: row.signed_up_at,
      activeClients: row.active_clients ?? 0,
      pendingInvites: row.pending_invites ?? 0,
      lastActivityAt: row.last_activity_at,
    }))
  }
}
