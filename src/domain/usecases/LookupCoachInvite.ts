import type { CoachInviteLookup } from '../entities/CoachInvite'
import type { IProfileRepository } from '../repositories/IProfileRepository'

/** What a coach invite link means for the signed-in person (P35.2); null for an unknown code */
export class LookupCoachInvite {
  private readonly repo: IProfileRepository

  constructor(repo: IProfileRepository) {
    this.repo = repo
  }

  execute(code: string): Promise<CoachInviteLookup | null> {
    const clean = code.trim()
    if (!clean) return Promise.resolve(null)
    return this.repo.lookupCoachInvite(clean)
  }
}
