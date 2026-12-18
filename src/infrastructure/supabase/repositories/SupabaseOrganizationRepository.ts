import type { SupabaseClient } from '@supabase/supabase-js'
import type {
  GymAction,
  GymActionType,
  GymMemberActivity,
  InviteRole,
  Organization,
  OrganizationInvite,
  OrganizationInviteLookup,
  OrganizationMembership,
  OrganizationPerson,
  OrgRole,
} from '@/domain/entities/Organization'
import type { IOrganizationRepository } from '@/domain/repositories/IOrganizationRepository'
import type {
  GymActionRow,
  GymMemberActivityRow,
  OrganizationInviteLookupRow,
  OrganizationInviteRow,
  OrganizationMembershipRow,
  OrganizationPersonRow,
  OrganizationRow,
} from '../types/OrganizationRow'
import { getCurrentUserId } from '../currentUser'

const toInvite = (row: OrganizationInviteRow): OrganizationInvite => ({
  id: row.id,
  orgId: row.org_id,
  role: row.role as InviteRole,
  code: row.code,
  expiresAt: row.expires_at,
})

const toOrganization = (row: OrganizationRow): Organization => ({ id: row.id, name: row.name, logoPath: row.logo_path })

/** Gyms (Epic 36), from a member's side. Read under RLS; only the admin creates gyms. */
export class SupabaseOrganizationRepository implements IOrganizationRepository {
  private readonly client: SupabaseClient

  constructor(client: SupabaseClient) {
    this.client = client
  }

  async listMyMemberships(): Promise<OrganizationMembership[]> {
    const userId = await getCurrentUserId(this.client)
    const { data, error } = await this.client
      .from('organization_members')
      .select('role, joined_at, organizations(id, name, logo_path)')
      .eq('user_id', userId)
      .eq('status', 'active')
      .order('joined_at')
    if (error) {
      throw new Error(`Failed to fetch your gyms: ${error.message}`)
    }
    return ((data ?? []) as unknown as OrganizationMembershipRow[])
      .filter((row) => row.organizations)
      .map((row) => ({ organization: toOrganization(row.organizations!), role: row.role as OrgRole, joinedAt: row.joined_at }))
  }

  async listInvites(orgId: string): Promise<OrganizationInvite[]> {
    const { data, error } = await this.client
      .from('organization_invites')
      .select('id, org_id, role, code, expires_at')
      .eq('org_id', orgId)
      .is('revoked_at', null)
      .order('role')
    if (error) {
      throw new Error(`Failed to fetch the gym links: ${error.message}`)
    }
    return ((data ?? []) as OrganizationInviteRow[]).map(toInvite)
  }

  async createInvite(orgId: string, role: InviteRole): Promise<OrganizationInvite> {
    const { data, error } = await this.client.rpc('create_organization_invite', { p_org: orgId, p_role: role })
    if (error || !data) {
      throw new Error(`Failed to create the gym link: ${error?.message ?? 'no data'}`)
    }
    return toInvite(data as OrganizationInviteRow)
  }

  async revokeInvite(inviteId: string): Promise<void> {
    const { error } = await this.client.rpc('revoke_organization_invite', { p_invite: inviteId })
    if (error) {
      throw new Error(`Failed to turn the gym link off: ${error.message}`)
    }
  }

  async lookupInvite(code: string): Promise<OrganizationInviteLookup | null> {
    const { data, error } = await this.client.rpc('get_organization_invite', { p_code: code })
    if (error) {
      throw new Error(`Failed to look up the gym link: ${error.message}`)
    }
    const row = ((data ?? []) as OrganizationInviteLookupRow[])[0]
    if (!row) return null
    return {
      orgId: row.org_id,
      orgName: row.org_name,
      role: row.role as InviteRole,
      usable: row.usable ?? false,
      myRole: (row.my_role as OrgRole | null) ?? null,
      coachAccessRevoked: row.coach_access_revoked ?? false,
    }
  }

  async join(code: string): Promise<OrgRole> {
    const { data, error } = await this.client.rpc('join_organization', { p_code: code })
    if (error) {
      throw new Error(`Failed to join the gym: ${error.message}`)
    }
    return data as OrgRole
  }

  async leave(orgId: string): Promise<void> {
    const { error } = await this.client.rpc('leave_organization', { p_org: orgId })
    if (error) {
      throw new Error(`Failed to leave the gym: ${error.message}`)
    }
  }

  async listPeople(orgId: string): Promise<OrganizationPerson[]> {
    const { data, error } = await this.client
      .from('organization_members')
      .select('user_id, role, joined_at, profiles(email, full_name)')
      .eq('org_id', orgId)
      .eq('status', 'active')
      .order('joined_at')
    if (error) {
      throw new Error(`Failed to fetch the gym's people: ${error.message}`)
    }
    return ((data ?? []) as unknown as OrganizationPersonRow[]).map((row) => ({
      userId: row.user_id,
      email: row.profiles?.email ?? '',
      fullName: row.profiles?.full_name ?? null,
      role: row.role as OrgRole,
      joinedAt: row.joined_at,
    }))
  }

  async removePerson(orgId: string, userId: string): Promise<void> {
    const { error } = await this.client.rpc('remove_organization_member', { p_org: orgId, p_user: userId })
    if (error) {
      throw new Error(`Failed to remove them from the gym: ${error.message}`)
    }
  }

  async getMemberActivity(orgId: string): Promise<GymMemberActivity[]> {
    const { data, error } = await this.client.rpc('get_organization_member_activity', { p_org: orgId })
    if (error) {
      throw new Error(`Failed to fetch the members' activity: ${error.message}`)
    }
    return ((data ?? []) as GymMemberActivityRow[]).map((row) => ({
      userId: row.user_id,
      joinedAt: row.joined_at,
      lastWorkoutAt: row.last_workout_at,
      workouts7d: row.workouts_7d ?? 0,
      workouts30d: row.workouts_30d ?? 0,
    }))
  }

  async listActions(orgId: string, limit?: number): Promise<GymAction[]> {
    const { data, error } = await this.client.rpc('list_organization_actions', { p_org: orgId, ...(limit ? { p_limit: limit } : {}) })
    if (error) {
      throw new Error(`Failed to fetch the gym's activity log: ${error.message}`)
    }
    return ((data ?? []) as GymActionRow[]).map((row) => ({
      id: row.id,
      action: row.action as GymActionType,
      detail: row.detail,
      createdAt: row.created_at,
      actorName: row.actor_name,
      targetName: row.target_name,
    }))
  }

  async rename(orgId: string, name: string): Promise<Organization> {
    const { data, error } = await this.client.rpc('rename_organization', { p_org: orgId, p_name: name })
    if (error || !data) {
      throw new Error(`Failed to rename the gym: ${error?.message ?? 'no data'}`)
    }
    return toOrganization(data as OrganizationRow)
  }
}
