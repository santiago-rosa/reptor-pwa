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

/** One gym as the app admin sees it (P36.1). Only the admin creates gyms and links their owners. */
export interface AdminOrganization {
  id: string
  name: string
  createdAt: string
  /** Null until the admin links an owner */
  owner: { id: string; email: string; fullName: string | null } | null
  coaches: number
  members: number
}

export interface CreateOrganizationInput {
  name: string
  /** The owner's account email; optional, the owner can be linked later */
  ownerEmail: string | null
}
