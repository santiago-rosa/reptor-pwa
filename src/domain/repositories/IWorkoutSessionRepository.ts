import type { WorkoutSession } from '../entities/WorkoutSession'

/**
 * Reads accept an optional `targetUserId` so a trainer can view a linked
 * client's history (defaults to the authenticated user). Writes are always
 * owner-only.
 */
export interface IWorkoutSessionRepository {
  save(session: WorkoutSession): Promise<WorkoutSession>
  findById(id: string, targetUserId?: string): Promise<WorkoutSession | null>
  findAll(targetUserId?: string): Promise<WorkoutSession[]>
}
