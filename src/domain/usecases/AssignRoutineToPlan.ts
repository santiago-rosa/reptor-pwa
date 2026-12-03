import type { IRoutineRepository } from '../repositories/IRoutineRepository'

export class AssignRoutineToPlan {
  private readonly routineRepository: IRoutineRepository

  constructor(routineRepository: IRoutineRepository) {
    this.routineRepository = routineRepository
  }

  /** `targetUserId`: a trainer filing a linked client's routine (defaults to the signed-in user) */
  async execute(routineId: string, planId: string | null, targetUserId?: string): Promise<void> {
    if (!routineId) {
      throw new Error('Routine ID is required')
    }
    return targetUserId
      ? this.routineRepository.assignToPlan(routineId, planId, targetUserId)
      : this.routineRepository.assignToPlan(routineId, planId)
  }
}
