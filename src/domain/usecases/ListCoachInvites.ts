import type { CoachInvite } from '../entities/CoachInvite'
import type { IAdminRepository } from '../repositories/IAdminRepository'

/** Open coach invite links, then recently closed ones (P35.2). Admin only. */
export class ListCoachInvites {
  private readonly repo: IAdminRepository

  constructor(repo: IAdminRepository) {
    this.repo = repo
  }

  execute(): Promise<CoachInvite[]> {
    return this.repo.listCoachInvites()
  }
}
