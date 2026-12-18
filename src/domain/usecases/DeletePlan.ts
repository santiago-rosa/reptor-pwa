import type { IPlanRepository } from '../repositories/IPlanRepository'

export class DeletePlan {
  private readonly planRepository: IPlanRepository

  constructor(planRepository: IPlanRepository) {
    this.planRepository = planRepository
  }

  /**
   * `targetUserId`: a trainer deleting a linked client's plan (defaults to the signed-in user);
   * null: a gym's own template, which has no owner (P36.5b)
   */
  async execute(id: string, targetUserId?: string | null): Promise<void> {
    if (!id) {
      throw new Error('Plan ID is required')
    }
    return targetUserId !== undefined && targetUserId !== '' ? this.planRepository.delete(id, targetUserId) : this.planRepository.delete(id)
  }
}
