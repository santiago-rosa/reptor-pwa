/** public.organizations (P36.1) */
export interface OrganizationRow {
  id: string
  name: string
  logo_path: string | null
}

/** public.organization_members with its gym embedded */
export interface OrganizationMembershipRow {
  role: string
  joined_at: string
  organizations: OrganizationRow | null
}
