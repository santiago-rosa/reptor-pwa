import type { Routine } from '../entities/Routine'

export interface CreateRoutineExerciseInput {
  exerciseId: string
  orderIndex: number
  sets: number
  repsMin: number
  repsMax?: number | null
}

export interface CreateRoutineInput {
  name: string
  planId?: string | null
  /** Owner of the new routine; defaults to the authenticated user */
  userId?: string | null
  exercises: CreateRoutineExerciseInput[]
}

export interface UpdateRoutineInput {
  id: string
  name?: string
  planId?: string | null
  exercises?: CreateRoutineExerciseInput[]
  /** Owner of the routine being updated; defaults to the authenticated user */
  targetUserId?: string
}

/**
 * `targetUserId` lets a trainer act on a linked client's data. When omitted,
 * the authenticated user is assumed. Authorization is enforced by the database.
 */
export interface IRoutineRepository {
  findAll(targetUserId?: string): Promise<Routine[]>
  findById(id: string, targetUserId?: string): Promise<Routine | null>
  save(input: CreateRoutineInput): Promise<Routine>
  update(input: UpdateRoutineInput): Promise<Routine>
  delete(id: string, targetUserId?: string): Promise<void>
  assignToPlan(routineId: string, planId: string | null, targetUserId?: string): Promise<void>
}
