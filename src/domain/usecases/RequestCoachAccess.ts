import type { CoachAccessStatus } from '../entities/CoachAccess'
import type { IProfileRepository } from '../repositories/IProfileRepository'

/** An athlete asks for Trainer Mode (P35.1). Asking twice is harmless; a coach is already approved. */
export class RequestCoachAccess {
  private readonly repo: IProfileRepository

  constructor(repo: IProfileRepository) {
    this.repo = repo
  }

  execute(): Promise<CoachAccessStatus> {
    return this.repo.requestCoachAccess()
  }
}
