import type { Plan } from '../entities/Plan'
import type { IPlanRepository } from '../repositories/IPlanRepository'

export class GetAllPlans {
  private readonly planRepository: IPlanRepository

  constructor(planRepository: IPlanRepository) {
    this.planRepository = planRepository
  }

  /** `targetUserId`: a trainer reading a linked client's data (defaults to the signed-in user) */
  async execute(targetUserId?: string, orgId?: string): Promise<Plan[]> {
    // A gym's staff reading a member's gym items (P36.4b)
    if (orgId) return this.planRepository.findAll(targetUserId, orgId)
    return targetUserId ? this.planRepository.findAll(targetUserId) : this.planRepository.findAll()
  }
}
