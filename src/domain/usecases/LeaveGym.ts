import type { IOrganizationRepository } from '../repositories/IOrganizationRepository'

/** A coach or member leaves a gym (P36.2). The owner can't: the admin changes owners. */
export class LeaveGym {
  private readonly repo: IOrganizationRepository

  constructor(repo: IOrganizationRepository) {
    this.repo = repo
  }

  execute(orgId: string): Promise<void> {
    if (!orgId) throw new Error('Gym ID is required')
    return this.repo.leave(orgId)
  }
}
