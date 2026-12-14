import type { AdminCoach } from '../entities/AdminCoach'
import type { IAdminRepository } from '../repositories/IAdminRepository'

/** Every account with Trainer Mode on, for the admin (P33.2). Refused by the database for anyone else. */
export class ListAdminCoaches {
  private readonly repo: IAdminRepository

  constructor(repo: IAdminRepository) {
    this.repo = repo
  }

  async execute(): Promise<AdminCoach[]> {
    return this.repo.listCoaches()
  }
}
