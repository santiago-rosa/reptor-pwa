import type { IOrganizationRepository } from '../repositories/IOrganizationRepository'

/** Whether the signed-in user may create a gym (P36.1) */
export class CanCreateOrganization {
  private readonly repo: IOrganizationRepository

  constructor(repo: IOrganizationRepository) {
    this.repo = repo
  }

  execute(): Promise<boolean> {
    return this.repo.canCreate()
  }
}
