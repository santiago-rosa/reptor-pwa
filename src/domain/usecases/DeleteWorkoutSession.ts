import type { IWorkoutSessionRepository } from '../repositories/IWorkoutSessionRepository'

/**
 * The athlete deletes one of their logged workouts (P29.4). It's gone for their coaches too, with
 * any feedback on it. A workout still waiting in the offline queue never reaches this: the store
 * removes it from the queue instead.
 */
export class DeleteWorkoutSession {
  private readonly repository: IWorkoutSessionRepository

  constructor(repository: IWorkoutSessionRepository) {
    this.repository = repository
  }

  async execute(id: string): Promise<void> {
    if (!id) throw new Error('Workout ID is required')
    await this.repository.delete(id)
  }
}
