import type { IAdminRepository } from '../repositories/IAdminRepository'

/** Whether the signed-in user may open admin mode (P33.1). The admin RPCs check again. */
export class CheckAdminAccess {
  private readonly repo: IAdminRepository

  constructor(repo: IAdminRepository) {
    this.repo = repo
  }

  async execute(): Promise<boolean> {
    return this.repo.isAdmin()
  }
}
