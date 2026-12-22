import { COACH_INVITE_LABEL_MAX, type CoachInvite } from '../entities/CoachInvite'
import type { IAdminRepository } from '../repositories/IAdminRepository'

/** The admin creates a single-use coach invite link (P35.2). Admin only: the database refuses anyone else. */
export class CreateCoachInvite {
  private readonly repo: IAdminRepository

  constructor(repo: IAdminRepository) {
    this.repo = repo
  }

  execute(label?: string | null): Promise<CoachInvite> {
    // The field caps the length; trimming keeps "  " from becoming a label
    const note = (label ?? '').trim().slice(0, COACH_INVITE_LABEL_MAX)
    return this.repo.createCoachInvite(note || null)
  }
}
