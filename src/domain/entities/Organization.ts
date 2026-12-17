/**
 * Training centers (Epic 36, ADR 52). A gym is an organisation people belong to with a role, never
 * a shared account. Owners and coaches are the gym's staff; members are its athletes.
 */
export type OrgRole = 'owner' | 'coach' | 'member'

export const GYM_NAME_MAX = 80

export interface Organization {
  id: string
  name: string
  logoPath: string | null
}

/** One gym the signed-in user belongs to (active memberships only) */
export interface OrganizationMembership {
  organization: Organization
  role: OrgRole
  joinedAt: string
}

/** What the admin sees about an account's gym (P36.1) */
export interface GymStatus {
  /** The admin allowed this account to create a gym */
  canCreate: boolean
  ownedOrgId: string | null
  ownedOrgName: string | null
}
