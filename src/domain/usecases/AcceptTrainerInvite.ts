import type { TrainerClient } from '../entities/TrainerClient'
import type { AcceptInviteInput, ITrainerClientRepository } from '../repositories/ITrainerClientRepository'
import { normalizeInviteCode } from './GetTrainerInviteByCode'
import { AppError } from '@/domain/errors'

export class AcceptTrainerInvite {
  private readonly repo: ITrainerClientRepository

  constructor(repo: ITrainerClientRepository) {
    this.repo = repo
  }

  async execute(input: AcceptInviteInput): Promise<TrainerClient> {
    if ('code' in input) {
      const code = normalizeInviteCode(input.code)
      if (!code) throw new AppError('inviteInvalid', 'Invite not found or no longer valid')
      return this.repo.acceptInvite({ code })
    }
    if (!input.inviteId) throw new Error('Invite ID is required')
    return this.repo.acceptInvite({ inviteId: input.inviteId })
  }
}
