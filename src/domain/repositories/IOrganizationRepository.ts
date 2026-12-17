import type { Organization, OrganizationMembership } from '../entities/Organization'

/** Gyms (Epic 36). The database decides who may create one and who belongs to which. */
export interface IOrganizationRepository {
  /** The caller's active memberships */
  listMyMemberships(): Promise<OrganizationMembership[]>
  /** Allowed by the admin and not already owning a gym */
  canCreate(): Promise<boolean>
  /** Creates a gym with the caller as owner */
  create(name: string): Promise<Organization>
}
