import type { WorkoutSession } from '../entities/WorkoutSession'
import type { IWorkoutSessionRepository } from '../repositories/IWorkoutSessionRepository'

export class GetWorkoutHistory {
  private readonly workoutSessionRepository: IWorkoutSessionRepository

  constructor(workoutSessionRepository: IWorkoutSessionRepository) {
    this.workoutSessionRepository = workoutSessionRepository
  }

  /** `targetUserId`: a trainer reading a linked client's data (defaults to the signed-in user) */
  async execute(targetUserId?: string): Promise<WorkoutSession[]> {
    return targetUserId ? this.workoutSessionRepository.findAll(targetUserId) : this.workoutSessionRepository.findAll()
  }
}
