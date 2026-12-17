import type { InviteRole, OrganizationInvite } from '../entities/Organization'
import type { IOrganizationRepository } from '../repositories/IOrganizationRepository'

/** The owner creates (or replaces) the coach or member link (P36.2) */
export class CreateGymInvite {
  private readonly repo: IOrganizationRepository

  constructor(repo: IOrganizationRepository) {
    this.repo = repo
  }

  execute(orgId: string, role: InviteRole): Promise<OrganizationInvite> {
    if (!orgId) throw new Error('Gym ID is required')
    return this.repo.createInvite(orgId, role)
  }
}
