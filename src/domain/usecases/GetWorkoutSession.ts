import type { WorkoutSession } from '../entities/WorkoutSession'
import type { IWorkoutSessionRepository } from '../repositories/IWorkoutSessionRepository'

export class GetWorkoutSession {
  private readonly workoutSessionRepository: IWorkoutSessionRepository

  constructor(workoutSessionRepository: IWorkoutSessionRepository) {
    this.workoutSessionRepository = workoutSessionRepository
  }

  /** `targetUserId` lets a trainer open a linked client's session (RLS decides access). */
  async execute(id: string, targetUserId?: string): Promise<WorkoutSession | null> {
    if (!id || !id.trim()) {
      throw new Error('Workout session ID is required')
    }
    return this.workoutSessionRepository.findById(id.trim(), targetUserId)
  }
}
