import type { IRoutineRepository } from '../repositories/IRoutineRepository'

export class DeleteRoutine {
  private readonly routineRepository: IRoutineRepository

  constructor(routineRepository: IRoutineRepository) {
    this.routineRepository = routineRepository
  }

  /**
   * `targetUserId`: a trainer deleting a linked client's routine (defaults to the signed-in user);
   * null: a gym's own template, which has no owner (P36.5b)
   */
  async execute(id: string, targetUserId?: string | null): Promise<void> {
    if (!id) {
      throw new Error('Routine ID is required')
    }
    return targetUserId !== undefined && targetUserId !== '' ? this.routineRepository.delete(id, targetUserId) : this.routineRepository.delete(id)
  }
}
