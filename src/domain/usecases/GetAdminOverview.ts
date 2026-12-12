import type { AdminOverview } from '../entities/AdminOverview'
import type { IAdminRepository } from '../repositories/IAdminRepository'

/** The whole app at a glance, for the admin (P33.1). Refused by the database for anyone else. */
export class GetAdminOverview {
  private readonly repo: IAdminRepository

  constructor(repo: IAdminRepository) {
    this.repo = repo
  }

  async execute(): Promise<AdminOverview> {
    return this.repo.getOverview()
  }
}
