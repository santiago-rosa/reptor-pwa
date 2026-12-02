import type { Plan } from '../entities/Plan'
import type { IPlanRepository } from '../repositories/IPlanRepository'

export class GetAllPlans {
  private readonly planRepository: IPlanRepository

  constructor(planRepository: IPlanRepository) {
    this.planRepository = planRepository
  }

  /** `targetUserId`: a trainer reading a linked client's data (defaults to the signed-in user) */
  async execute(targetUserId?: string): Promise<Plan[]> {
    return targetUserId ? this.planRepository.findAll(targetUserId) : this.planRepository.findAll()
  }
}
