import { normalizeAthleteNotes, type WorkoutSession } from '../entities/WorkoutSession'
import { normalizeSupersetGroups } from '../entities/Superset'
import type { IWorkoutSessionRepository } from '../repositories/IWorkoutSessionRepository'

export class FinishSession {
  private readonly workoutSessionRepository: IWorkoutSessionRepository

  constructor(workoutSessionRepository: IWorkoutSessionRepository) {
    this.workoutSessionRepository = workoutSessionRepository
  }

  async execute(session: WorkoutSession): Promise<WorkoutSession> {
    if (!session.id) {
      throw new Error('Session ID is required')
    }

    const finishedSession: WorkoutSession = {
      ...session,
      finishedAt: session.finishedAt ?? new Date(),
      exercises: normalizeSupersetGroups(session.exercises).map((ex) => ({ ...ex, athleteNotes: normalizeAthleteNotes(ex.athleteNotes) })),
    }

    return this.workoutSessionRepository.save(finishedSession)
  }
}
