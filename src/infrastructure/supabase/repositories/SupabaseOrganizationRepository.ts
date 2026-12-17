import type { SupabaseClient } from '@supabase/supabase-js'
import type { Organization, OrganizationMembership, OrgRole } from '@/domain/entities/Organization'
import type { IOrganizationRepository } from '@/domain/repositories/IOrganizationRepository'
import type { OrganizationMembershipRow, OrganizationRow } from '../types/OrganizationRow'
import { getCurrentUserId } from '../currentUser'

const toOrganization = (row: OrganizationRow): Organization => ({ id: row.id, name: row.name, logoPath: row.logo_path })

/** Gyms (Epic 36). Read under RLS; every write goes through a SECURITY DEFINER RPC. */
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

  async canCreate(): Promise<boolean> {
    const { data, error } = await this.client.rpc('can_create_organization')
    if (error) {
      throw new Error(`Failed to check gym permission: ${error.message}`)
    }
    return data === true
  }

  async create(name: string): Promise<Organization> {
    const { data, error } = await this.client.rpc('create_organization', { p_name: name })
    if (error || !data) {
      throw new Error(`Failed to create the gym: ${error?.message ?? 'no data'}`)
    }
    return toOrganization(data as OrganizationRow)
  }
}
