import type { TrainerInviteLookup } from '../entities/TrainerInvite'
import type { ITrainerClientRepository } from '../repositories/ITrainerClientRepository'

export const normalizeInviteCode = (code: string): string | null => {
  const normalized = code.trim().toUpperCase()
  return /^[A-Z0-9]{6,32}$/.test(normalized) ? normalized : null
}

export class GetTrainerInviteByCode {
  private readonly repo: ITrainerClientRepository

  constructor(repo: ITrainerClientRepository) {
    this.repo = repo
  }

  async execute(code: string): Promise<TrainerInviteLookup | null> {
    const normalized = normalizeInviteCode(code)
    if (!normalized) return null
    return this.repo.getInviteByCode(normalized)
  }
}
