import type { OrganizationMembership } from '../entities/Organization'

/** Gyms (Epic 36), from a member's side. Only the app admin creates gyms (IAdminRepository). */
export interface IOrganizationRepository {
  /** The caller's active memberships */
  listMyMemberships(): Promise<OrganizationMembership[]>
}
