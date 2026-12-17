import { GYM_NAME_MAX, type CreateOrganizationInput, type Organization } from '../entities/Organization'
import type { IAdminRepository } from '../repositories/IAdminRepository'
import { AppError } from '../errors'
import { normalizeOwnerEmail } from './SetOrganizationOwner'

/** The app admin creates a gym, optionally linking its owner by email (P36.1) */
export class CreateAdminOrganization {
  private readonly repo: IAdminRepository

  constructor(repo: IAdminRepository) {
    this.repo = repo
  }

  async execute(input: CreateOrganizationInput): Promise<Organization> {
    const name = input.name.trim()
    if (!name) throw new AppError('gymNameRequired', 'Gym name is required')
    if (name.length > GYM_NAME_MAX) {
      throw new AppError('gymNameTooLong', `Gym name can be at most ${GYM_NAME_MAX} characters`, { max: GYM_NAME_MAX })
    }
    const ownerEmail = input.ownerEmail?.trim() ? normalizeOwnerEmail(input.ownerEmail) : null
    return this.repo.createOrganization({ name, ownerEmail })
  }
}
