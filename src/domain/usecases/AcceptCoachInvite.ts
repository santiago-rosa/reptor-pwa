import type { CoachAccessStatus } from '../entities/CoachAccess'
import type { IProfileRepository } from '../repositories/IProfileRepository'

/** Uses a coach invite link: Trainer Mode on, the link used up (P35.2) */
export class AcceptCoachInvite {
  private readonly repo: IProfileRepository

  constructor(repo: IProfileRepository) {
    this.repo = repo
  }

  execute(code: string): Promise<CoachAccessStatus> {
    const clean = code.trim()
    if (!clean) throw new Error('Invite code is required')
    return this.repo.acceptCoachInvite(clean)
  }
}
