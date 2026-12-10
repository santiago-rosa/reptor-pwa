import type { TrainerClient } from '../entities/TrainerClient'
import type { ITrainerClientRepository } from '../repositories/ITrainerClientRepository'
import { AppError } from '@/domain/errors'

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export class InviteClient {
  private readonly repo: ITrainerClientRepository

  constructor(repo: ITrainerClientRepository) {
    this.repo = repo
  }

  /** `email` is optional: without it, a shareable invite link is created. */
  async execute(email?: string | null): Promise<TrainerClient> {
    const normalized = email?.trim().toLowerCase() || null
    if (normalized && (normalized.length > 254 || !EMAIL_RE.test(normalized))) {
      throw new AppError('invalidEmail', 'Invalid email address')
    }
    return this.repo.inviteClient(normalized)
  }
}
