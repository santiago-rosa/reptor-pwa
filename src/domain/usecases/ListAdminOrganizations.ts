import type { AdminOrganization } from '../entities/Organization'
import type { IAdminRepository } from '../repositories/IAdminRepository'

/** Every gym, for the app admin (P36.1). The database refuses anyone else. */
export class ListAdminOrganizations {
  private readonly repo: IAdminRepository

  constructor(repo: IAdminRepository) {
    this.repo = repo
  }

  execute(): Promise<AdminOrganization[]> {
    return this.repo.listOrganizations()
  }
}
