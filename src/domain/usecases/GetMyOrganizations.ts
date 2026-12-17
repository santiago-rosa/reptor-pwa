import type { OrganizationMembership } from '../entities/Organization'
import type { IOrganizationRepository } from '../repositories/IOrganizationRepository'

/** The gyms the signed-in user belongs to (P36.1) */
export class GetMyOrganizations {
  private readonly repo: IOrganizationRepository

  constructor(repo: IOrganizationRepository) {
    this.repo = repo
  }

  execute(): Promise<OrganizationMembership[]> {
    return this.repo.listMyMemberships()
  }
}
