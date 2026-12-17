import type { IOrganizationRepository } from '../repositories/IOrganizationRepository'

/** The owner removes a coach or member (P36.2) */
export class RemoveGymPerson {
  private readonly repo: IOrganizationRepository

  constructor(repo: IOrganizationRepository) {
    this.repo = repo
  }

  execute(orgId: string, userId: string): Promise<void> {
    if (!orgId || !userId) throw new Error('Gym and user IDs are required')
    return this.repo.removePerson(orgId, userId)
  }
}
