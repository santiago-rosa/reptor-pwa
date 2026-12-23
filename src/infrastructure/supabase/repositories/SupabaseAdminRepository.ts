import type { SupabaseClient } from '@supabase/supabase-js'
import type { AdminCoach } from '@/domain/entities/AdminCoach'
import type { AdminCoachClient, AdminCoachProfile } from '@/domain/entities/AdminCoachDetail'
import type { AdminOverview } from '@/domain/entities/AdminOverview'
import type { AdminOrganization, CreateOrganizationInput, Organization } from '@/domain/entities/Organization'
import type { OrganizationRow } from '../types/OrganizationRow'
import { COACH_ACCESS_STATUSES, type CoachAccessRequest, type CoachAccessStatus } from '@/domain/entities/CoachAccess'
import type { CoachSubscription, SetCoachSubscriptionInput, SubscriptionStatus } from '@/domain/entities/CoachSubscription'
import type { IAdminRepository } from '@/domain/repositories/IAdminRepository'
import { COACH_INVITE_STATUSES, type CoachInvite, type CoachInviteStatus } from '@/domain/entities/CoachInvite'
import { LINK_TREE_KINDS, type LinkTreeKind, type LinkTreeRow } from '@/domain/entities/LinkTree'
import type { AdminCoachClientRow, AdminCoachDetailRow, AdminCoachRow, AdminOverviewRow, CoachAccessRequestRow, CoachSubscriptionRow, AdminOrganizationRow, CoachInviteRow, CreatedCoachInviteRow, LinkTreeRowDto } from '../types/AdminRow'

const toCoachInviteStatus = (status: string): CoachInviteStatus => {
  if (!COACH_INVITE_STATUSES.includes(status as CoachInviteStatus)) {
    throw new Error(`Failed to read coach invites: unexpected status ${status}`)
  }
  return status as CoachInviteStatus
}

const toCoachInvite = (row: CoachInviteRow): CoachInvite => ({
  id: row.id,
  code: row.code,
  label: row.label,
  status: toCoachInviteStatus(row.status),
  createdAt: row.created_at,
  expiresAt: row.expires_at,
  closedAt: row.closed_at,
  usedBy: row.used_by ? { id: row.used_by, email: row.used_by_email, fullName: row.used_by_name } : null,
})

const toLinkTreeRow = (row: LinkTreeRowDto): LinkTreeRow => {
  if (!LINK_TREE_KINDS.includes(row.kind as LinkTreeKind)) {
    throw new Error(`Failed to read the org chart: unexpected kind ${row.kind}`)
  }
  return {
    kind: row.kind as LinkTreeKind,
    linkId: row.link_id,
    org: row.org_id ? { id: row.org_id, name: row.org_name ?? '' } : null,
    coach: row.coach_id ? { id: row.coach_id, email: row.coach_email ?? '', fullName: row.coach_name } : null,
    person: row.person_id
      ? {
          id: row.person_id,
          email: row.person_email ?? '',
          fullName: row.person_name,
          isTrainer: row.person_is_trainer ?? false,
          trainerRevoked: row.person_trainer_revoked ?? false,
          blocked: row.person_blocked ?? false,
          isAdmin: row.person_is_admin ?? false,
        }
      : null,
    inviteEmail: row.invite_email,
    linkedOn: row.linked_on,
  }
}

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

  async listOrganizations(): Promise<AdminOrganization[]> {
    const { data, error } = await this.client.rpc('admin_list_organizations')
    if (error) {
      throw new Error(`Failed to fetch the gyms: ${error.message}`)
    }
    return ((data ?? []) as AdminOrganizationRow[]).map((row) => ({
      id: row.org_id,
      name: row.name,
      createdAt: row.created_at,
      owner: row.owner_id ? { id: row.owner_id, email: row.owner_email ?? '', fullName: row.owner_name } : null,
      coaches: row.coaches ?? 0,
      members: row.members ?? 0,
    }))
  }

  async createOrganization(input: CreateOrganizationInput): Promise<Organization> {
    const { data, error } = await this.client.rpc('admin_create_organization', { p_name: input.name, p_owner_email: input.ownerEmail })
    if (error || !data) {
      throw new Error(`Failed to create the gym: ${error?.message ?? 'no data'}`)
    }
    const row = data as OrganizationRow
    return { id: row.id, name: row.name, logoPath: row.logo_path }
  }

  async setOrganizationOwner(orgId: string, ownerEmail: string): Promise<void> {
    const { error } = await this.client.rpc('admin_set_organization_owner', { p_org: orgId, p_owner_email: ownerEmail })
    if (error) {
      throw new Error(`Failed to set the gym owner: ${error.message}`)
    }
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

  async createCoachInvite(label: string | null): Promise<CoachInvite> {
    const { data, error } = await this.client.rpc('admin_create_coach_invite', { p_label: label })
    if (error) {
      throw new Error(`Failed to create the coach invite: ${error.message}`)
    }
    const row = ((data ?? []) as CreatedCoachInviteRow[])[0]
    if (!row) throw new Error('Failed to create the coach invite: no link returned')
    return toCoachInvite({ ...row, status: 'open', closed_at: null, used_by: null, used_by_email: null, used_by_name: null })
  }

  async listCoachInvites(): Promise<CoachInvite[]> {
    const { data, error } = await this.client.rpc('admin_list_coach_invites')
    if (error) {
      throw new Error(`Failed to fetch coach invites: ${error.message}`)
    }
    return ((data ?? []) as CoachInviteRow[]).map(toCoachInvite)
  }

  async revokeCoachInvite(inviteId: string): Promise<void> {
    const { error } = await this.client.rpc('admin_revoke_coach_invite', { p_invite: inviteId })
    if (error) {
      throw new Error(`Failed to turn the coach invite off: ${error.message}`)
    }
  }

  async listLinkTree(): Promise<LinkTreeRow[]> {
    const { data, error } = await this.client.rpc('admin_list_link_tree')
    if (error) {
      throw new Error(`Failed to fetch the org chart: ${error.message}`)
    }
    return ((data ?? []) as LinkTreeRowDto[]).map(toLinkTreeRow)
  }

  async endTrainerLink(linkId: string): Promise<void> {
    const { error } = await this.client.rpc('admin_end_trainer_link', { p_link: linkId })
    if (error) throw new Error(`Failed to unlink: ${error.message}`)
  }

  async removeFromGym(orgId: string, userId: string): Promise<void> {
    const { error } = await this.client.rpc('admin_remove_organization_member', { p_org: orgId, p_user: userId })
    if (error) throw new Error(`Failed to remove from the gym: ${error.message}`)
  }

  async cancelTrainerInvite(inviteId: string): Promise<void> {
    const { error } = await this.client.rpc('admin_cancel_trainer_invite', { p_invite: inviteId })
    if (error) throw new Error(`Failed to cancel the invite: ${error.message}`)
  }
}
