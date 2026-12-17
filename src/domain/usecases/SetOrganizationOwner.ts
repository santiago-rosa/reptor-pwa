import type { IAdminRepository } from '../repositories/IAdminRepository'
import { AppError } from '../errors'

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

/** Trimmed and lower-cased; an invalid address is the user's mistake, so it's an AppError */
export const normalizeOwnerEmail = (email: string): string => {
  const normalized = email.trim().toLowerCase()
  if (!normalized || normalized.length > 254 || !EMAIL_RE.test(normalized)) {
    throw new AppError('invalidEmail', 'Invalid email address')
  }
  return normalized
}

/**
 * The app admin links (or changes) a gym's owner by the account's email (P36.1). The account must
 * have signed in once; the previous owner stays in the gym as a coach.
 */
export class SetOrganizationOwner {
  private readonly repo: IAdminRepository

  constructor(repo: IAdminRepository) {
    this.repo = repo
  }

  execute(orgId: string, ownerEmail: string): Promise<void> {
    if (!orgId) throw new Error('Gym ID is required')
    return this.repo.setOrganizationOwner(orgId, normalizeOwnerEmail(ownerEmail))
  }
}
