import type { GymMemberActivity } from '../entities/Organization'
import type { IOrganizationRepository } from '../repositories/IOrganizationRepository'

/** Each current member's training counts, for the gym dashboard (P36.7a); staff only */
export class GetGymMemberActivity {
  private readonly repo: IOrganizationRepository

  constructor(repo: IOrganizationRepository) {
    this.repo = repo
  }

  execute(orgId: string): Promise<GymMemberActivity[]> {
    if (!orgId) throw new Error('Gym ID is required')
    return this.repo.getMemberActivity(orgId)
  }
}
