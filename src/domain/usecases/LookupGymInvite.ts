import type { OrganizationInviteLookup } from '../entities/Organization'
import type { IOrganizationRepository } from '../repositories/IOrganizationRepository'

/** What a gym link offers, for the join page (P36.2) */
export class LookupGymInvite {
  private readonly repo: IOrganizationRepository

  constructor(repo: IOrganizationRepository) {
    this.repo = repo
  }

  execute(code: string): Promise<OrganizationInviteLookup | null> {
    const trimmed = code.trim()
    if (!trimmed) return Promise.resolve(null)
    return this.repo.lookupInvite(trimmed)
  }
}
