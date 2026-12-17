import type { OrganizationInvite } from '../entities/Organization'
import type { IOrganizationRepository } from '../repositories/IOrganizationRepository'

/** The gym's live links, for its owner (P36.2) */
export class GetGymInvites {
  private readonly repo: IOrganizationRepository

  constructor(repo: IOrganizationRepository) {
    this.repo = repo
  }

  execute(orgId: string): Promise<OrganizationInvite[]> {
    if (!orgId) throw new Error('Gym ID is required')
    return this.repo.listInvites(orgId)
  }
}
