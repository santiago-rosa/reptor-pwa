import type { AdminCoachDetail } from '../entities/AdminCoachDetail'
import type { IAdminRepository } from '../repositories/IAdminRepository'

/** One coach and their active clients, for the admin (P33.3). Null when the account doesn't exist. */
export class GetAdminCoachDetail {
  private readonly repo: IAdminRepository

  constructor(repo: IAdminRepository) {
    this.repo = repo
  }

  async execute(coachId: string): Promise<AdminCoachDetail | null> {
    const [coach, clients] = await Promise.all([this.repo.getCoach(coachId), this.repo.listCoachClients(coachId)])
    return coach ? { coach, clients } : null
  }
}
