import type { Routine } from '../entities/Routine'
import type { IRoutineRepository } from '../repositories/IRoutineRepository'

export class GetAllRoutines {
  private readonly routineRepository: IRoutineRepository

  constructor(routineRepository: IRoutineRepository) {
    this.routineRepository = routineRepository
  }

  /** `targetUserId`: a trainer reading a linked client's data (defaults to the signed-in user) */
  async execute(targetUserId?: string): Promise<Routine[]> {
    return targetUserId ? this.routineRepository.findAll(targetUserId) : this.routineRepository.findAll()
  }
}
