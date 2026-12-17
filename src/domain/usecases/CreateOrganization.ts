import { GYM_NAME_MAX, type Organization } from '../entities/Organization'
import type { IOrganizationRepository } from '../repositories/IOrganizationRepository'
import { AppError } from '../errors'

/** Creates a gym with the caller as owner (P36.1). Only accounts the admin allowed may: the database refuses the rest. */
export class CreateOrganization {
  private readonly repo: IOrganizationRepository

  constructor(repo: IOrganizationRepository) {
    this.repo = repo
  }

  async execute(name: string): Promise<Organization> {
    const trimmed = name.trim()
    if (!trimmed) throw new AppError('gymNameRequired', 'Gym name is required')
    if (trimmed.length > GYM_NAME_MAX) {
      throw new AppError('gymNameTooLong', `Gym name can be at most ${GYM_NAME_MAX} characters`, { max: GYM_NAME_MAX })
    }
    return this.repo.create(trimmed)
  }
}
