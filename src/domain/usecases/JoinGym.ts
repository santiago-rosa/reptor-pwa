import type { OrgRole } from '../entities/Organization'
import type { IOrganizationRepository } from '../repositories/IOrganizationRepository'

/** Joins a gym with a link; a coach link switches Trainer Mode on (P36.2) */
export class JoinGym {
  private readonly repo: IOrganizationRepository

  constructor(repo: IOrganizationRepository) {
    this.repo = repo
  }

  execute(code: string): Promise<OrgRole> {
    if (!code.trim()) throw new Error('Invite code is required')
    return this.repo.join(code.trim())
  }
}
