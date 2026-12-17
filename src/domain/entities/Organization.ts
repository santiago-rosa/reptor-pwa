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

/** Gym links are for coaches or members; nobody joins as owner (P36.2) */
export type InviteRole = 'coach' | 'member'

/** A live gym link, as its owner sees it (P36.2) */
export interface OrganizationInvite {
  id: string
  orgId: string
  role: InviteRole
  code: string
  /** Coach links expire after 7 days; member links (front-desk QR) don't */
  expiresAt: string | null
}

/** What a gym link offers, for the join page (P36.2) */
export interface OrganizationInviteLookup {
  orgId: string
  orgName: string
  role: InviteRole
  /** False once the owner turned it off or replaced it, or it expired */
  usable: boolean
  /** The caller's current role in that gym, if they're already in */
  myRole: OrgRole | null
  /** The admin revoked this account's coach access: a coach link can't undo that */
  coachAccessRevoked: boolean
}

/** Someone in a gym, as its owner sees them (P36.2) */
export interface OrganizationPerson {
  userId: string
  email: string
  fullName: string | null
  role: OrgRole
  joinedAt: string
}
