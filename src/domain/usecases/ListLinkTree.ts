import type { LinkTreeRow } from '../entities/LinkTree'
import type { IAdminRepository } from '../repositories/IAdminRepository'

/** Every active link for the admin org chart (P39.1). Admin only: the database refuses anyone else. */
export class ListLinkTree {
  private readonly repo: IAdminRepository

  constructor(repo: IAdminRepository) {
    this.repo = repo
  }

  execute(): Promise<LinkTreeRow[]> {
    return this.repo.listLinkTree()
  }
}
