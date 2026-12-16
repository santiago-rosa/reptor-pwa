import type { CoachAccessStatus } from '../entities/CoachAccess'
import type { IProfileRepository } from '../repositories/IProfileRepository'

/** The signed-in user's coach access (P35.1) */
export class GetCoachAccess {
  private readonly repo: IProfileRepository

  constructor(repo: IProfileRepository) {
    this.repo = repo
  }

  execute(): Promise<CoachAccessStatus> {
    return this.repo.getCoachAccess()
  }
}
