import type {
  InviteRole,
  OrganizationInvite,
  OrganizationInviteLookup,
  OrganizationMembership,
  OrganizationPerson,
  OrgRole,
} from '../entities/Organization'

/** Gyms (Epic 36), from a member's or owner's side. Only the app admin creates gyms (IAdminRepository). */
export interface IOrganizationRepository {
  /** The caller's active memberships */
  listMyMemberships(): Promise<OrganizationMembership[]>
  /** The gym's live links; owner only (P36.2) */
  listInvites(orgId: string): Promise<OrganizationInvite[]>
  /** A new link for a role, replacing the previous one; owner only */
  createInvite(orgId: string, role: InviteRole): Promise<OrganizationInvite>
  /** Turns a link off; owner only */
  revokeInvite(inviteId: string): Promise<void>
  /** What a link offers; null for an unknown code */
  lookupInvite(code: string): Promise<OrganizationInviteLookup | null>
  /** Joins with a link; returns the role joined as */
  join(code: string): Promise<OrgRole>
  /** Leaves a gym (not for the owner) */
  leave(orgId: string): Promise<void>
  /** Everyone active in the gym; for staff */
  listPeople(orgId: string): Promise<OrganizationPerson[]>
  /** Removes a coach or member; owner only */
  removePerson(orgId: string, userId: string): Promise<void>
}
