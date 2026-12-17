import type { SupabaseClient } from '@supabase/supabase-js'
import type { AdminCoach } from '@/domain/entities/AdminCoach'
import type { AdminCoachClient, AdminCoachProfile } from '@/domain/entities/AdminCoachDetail'
import type { AdminOverview } from '@/domain/entities/AdminOverview'
import type { GymStatus } from '@/domain/entities/Organization'
import { COACH_ACCESS_STATUSES, type CoachAccessRequest, type CoachAccessStatus } from '@/domain/entities/CoachAccess'
import type { CoachSubscription, SetCoachSubscriptionInput, SubscriptionStatus } from '@/domain/entities/CoachSubscription'
import type { IAdminRepository } from '@/domain/repositories/IAdminRepository'
import type { AdminCoachClientRow, AdminCoachDetailRow, AdminCoachRow, AdminOverviewRow, CoachAccessRequestRow, CoachSubscriptionRow, GymStatusRow } from '../types/AdminRow'

const toSubscription = (row: CoachSubscriptionRow): CoachSubscription => ({
  coachId: row.coach_id,
  plan: row.plan,
  status: row.status as SubscriptionStatus,
  paidUntil: row.paid_until,
  note: row.note,
  updatedAt: row.updated_at,
})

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
      isTrainer: row.is_trainer ?? true,
      blocked: row.blocked ?? false,
    }))
  }

  async getCoach(coachId: string): Promise<AdminCoachProfile | null> {
    const { data, error } = await this.client.rpc('admin_get_coach', { p_coach_id: coachId })
    if (error) {
      throw new Error(`Failed to fetch the coach: ${error.message}`)
    }
    const row = ((data ?? []) as AdminCoachDetailRow[])[0]
    if (!row) return null
    return {
      id: row.coach_id,
      email: row.email,
      fullName: row.full_name,
      isTrainer: row.is_trainer ?? false,
      blocked: row.blocked ?? false,
      isAdmin: row.is_admin ?? false,
      signedUpAt: row.signed_up_at,
      activeClients: row.active_clients ?? 0,
      pendingInvites: row.pending_invites ?? 0,
      clientPlans: row.client_plans ?? 0,
      templates: row.templates ?? 0,
      planEditsLast30Days: row.plan_edits_last_30_days ?? 0,
      feedbackLast30Days: row.feedback_last_30_days ?? 0,
      lastActivityAt: row.last_activity_at,
    }
  }

  async listCoachClients(coachId: string): Promise<AdminCoachClient[]> {
    const { data, error } = await this.client.rpc('admin_list_coach_clients', { p_coach_id: coachId })
    if (error) {
      throw new Error(`Failed to fetch the coach's clients: ${error.message}`)
    }
    return ((data ?? []) as AdminCoachClientRow[]).map((row) => ({
      id: row.client_id,
      email: row.email,
      fullName: row.full_name,
      linkedSince: row.linked_since,
      workoutsLast30Days: row.workouts_last_30_days ?? 0,
      lastWorkoutAt: row.last_workout_at,
    }))
  }

  async listSubscriptions(): Promise<CoachSubscription[]> {
    const { data, error } = await this.client.rpc('admin_list_coach_subscriptions')
    if (error) {
      throw new Error(`Failed to fetch payment status: ${error.message}`)
    }
    return ((data ?? []) as CoachSubscriptionRow[]).map(toSubscription)
  }

  async setSubscription(input: SetCoachSubscriptionInput): Promise<CoachSubscription> {
    const { data, error } = await this.client.rpc('admin_set_coach_subscription', {
      p_coach_id: input.coachId,
      p_plan: input.plan,
      p_status: input.status,
      p_paid_until: input.paidUntil,
      p_note: input.note,
    })
    if (error) {
      throw new Error(`Failed to save payment status: ${error.message}`)
    }
    const row = ((data ?? []) as CoachSubscriptionRow[])[0]
    if (!row) throw new Error('Failed to save payment status: no data')
    return toSubscription(row)
  }

  async setTrainerMode(userId: string, on: boolean): Promise<boolean> {
    const { data, error } = await this.client.rpc('admin_set_trainer_mode', { p_user_id: userId, p_on: on })
    if (error) {
      throw new Error(`Failed to change Trainer Mode: ${error.message}`)
    }
    return data === true
  }

  async setAccountBlocked(userId: string, blocked: boolean): Promise<boolean> {
    const { data, error } = await this.client.rpc('admin_set_account_blocked', { p_user_id: userId, p_blocked: blocked })
    if (error) {
      throw new Error(`Failed to ${blocked ? 'block' : 'unblock'} the account: ${error.message}`)
    }
    return data === true
  }

  async setGymCreator(userId: string, allowed: boolean): Promise<boolean> {
    const { data, error } = await this.client.rpc('admin_set_gym_creator', { p_user_id: userId, p_allowed: allowed })
    if (error) {
      throw new Error(`Failed to change the gym permission: ${error.message}`)
    }
    return data === true
  }

  async getGymStatus(userId: string): Promise<GymStatus> {
    const { data, error } = await this.client.rpc('admin_get_gym_status', { p_user_id: userId })
    if (error) {
      throw new Error(`Failed to fetch the gym status: ${error.message}`)
    }
    const row = ((data ?? []) as GymStatusRow[])[0]
    return { canCreate: row?.can_create ?? false, ownedOrgId: row?.owned_org_id ?? null, ownedOrgName: row?.owned_org_name ?? null }
  }

  async listCoachRequests(): Promise<CoachAccessRequest[]> {
    const { data, error } = await this.client.rpc('admin_list_coach_requests')
    if (error) {
      throw new Error(`Failed to fetch coach requests: ${error.message}`)
    }
    return ((data ?? []) as CoachAccessRequestRow[]).map((row) => ({
      userId: row.user_id,
      email: row.email,
      fullName: row.full_name,
      requestedAt: row.requested_at,
    }))
  }

  async decideCoachRequest(userId: string, approve: boolean): Promise<CoachAccessStatus> {
    const { data, error } = await this.client.rpc('admin_decide_coach_request', { p_user_id: userId, p_approve: approve })
    if (error) {
      throw new Error(`Failed to answer the coach request: ${error.message}`)
    }
    if (!COACH_ACCESS_STATUSES.includes(data as CoachAccessStatus)) {
      throw new Error(`Failed to answer the coach request: unexpected answer ${String(data)}`)
    }
    return data as CoachAccessStatus
  }
}
