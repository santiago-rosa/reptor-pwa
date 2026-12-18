import { GYM_NAME_MAX, type Organization } from '../entities/Organization'
import type { IOrganizationRepository } from '../repositories/IOrganizationRepository'
import { AppError } from '../errors'

/** The owner renames the gym (P36.7a, rule 15). Same rules as the admin's create. */
export class RenameGym {
  private readonly repo: IOrganizationRepository

  constructor(repo: IOrganizationRepository) {
    this.repo = repo
  }

  async execute(orgId: string, rawName: string): Promise<Organization> {
    if (!orgId) throw new Error('Gym ID is required')
    const name = rawName.trim()
    if (!name) throw new AppError('gymNameRequired', 'Gym name is required')
    if (name.length > GYM_NAME_MAX) {
      throw new AppError('gymNameTooLong', `Gym name can be at most ${GYM_NAME_MAX} characters`, { max: GYM_NAME_MAX })
    }
    return this.repo.rename(orgId, name)
  }
}
