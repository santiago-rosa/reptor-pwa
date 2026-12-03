import type { IPlanRepository } from '../repositories/IPlanRepository'

export class DeletePlan {
  private readonly planRepository: IPlanRepository

  constructor(planRepository: IPlanRepository) {
    this.planRepository = planRepository
  }

  /** `targetUserId`: a trainer deleting a linked client's plan (defaults to the signed-in user) */
  async execute(id: string, targetUserId?: string): Promise<void> {
    if (!id) {
      throw new Error('Plan ID is required')
    }
    return targetUserId ? this.planRepository.delete(id, targetUserId) : this.planRepository.delete(id)
  }
}
