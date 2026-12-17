import type { OrganizationPerson } from '../entities/Organization'
import type { IOrganizationRepository } from '../repositories/IOrganizationRepository'

/** Everyone active in a gym, for its staff (P36.2) */
export class GetGymPeople {
  private readonly repo: IOrganizationRepository

  constructor(repo: IOrganizationRepository) {
    this.repo = repo
  }

  execute(orgId: string): Promise<OrganizationPerson[]> {
    if (!orgId) throw new Error('Gym ID is required')
    return this.repo.listPeople(orgId)
  }
}
