import type { GymAction } from '../entities/Organization'
import type { IOrganizationRepository } from '../repositories/IOrganizationRepository'

/** How many log entries the owner's Settings page shows */
export const GYM_ACTION_LOG_LIMIT = 100

/** The gym's action log, newest first (P36.7a, rule 15); owner only */
export class GetGymActionLog {
  private readonly repo: IOrganizationRepository

  constructor(repo: IOrganizationRepository) {
    this.repo = repo
  }

  execute(orgId: string): Promise<GymAction[]> {
    if (!orgId) throw new Error('Gym ID is required')
    return this.repo.listActions(orgId, GYM_ACTION_LOG_LIMIT)
  }
}
