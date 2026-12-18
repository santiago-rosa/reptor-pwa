import type { Routine } from '../entities/Routine'

export interface CreateRoutineExerciseInput {
  exerciseId: string
  orderIndex: number
  sets: number
  repsMin: number
  repsMax?: number | null
  notes?: string | null
  /** P24.2; the use cases normalize it (normalizeSupersetGroups) */
  supersetGroup?: number | null
  /** P27.3: a timed target in seconds; the use cases normalize it (normalizeExerciseTarget) */
  targetSeconds?: number | null
}

export interface CreateRoutineInput {
  name: string
  planId?: string | null
  /** Owner of the new routine; defaults to the authenticated user */
  userId?: string | null
  /** Create it as one of the signed-in trainer's templates (always in their own account) */
  isTemplate?: boolean
  /** A gym routine for a gym member (P36.4b); only the gym's staff may create one */
  orgId?: string | null
  notes?: string | null
  exercises: CreateRoutineExerciseInput[]
}

export interface UpdateRoutineInput {
  id: string
  name?: string
  planId?: string | null
  /** Omit to leave the routine's notes unchanged */
  notes?: string | null
  exercises?: CreateRoutineExerciseInput[]
  /** Owner of the routine being updated; defaults to the authenticated user */
  targetUserId?: string | null
}

/**
 * `targetUserId` lets a trainer act on a linked client's data. When omitted,
 * the authenticated user is assumed. Authorization is enforced by the database.
 */
export interface IRoutineRepository {
  /** Library routines (never templates) */
  /** See IPlanRepository.findAll: personal for a coach's client view; `orgId` for a gym's (P36.4b) */
  findAll(targetUserId?: string, orgId?: string): Promise<Routine[]>
  /** The signed-in trainer's template routines */
  findTemplates(orgId?: string): Promise<Routine[]>
  /** Deep-copy a template routine into a client's account (as a loose routine); returns the new id */
  cloneToClient(templateRoutineId: string, clientId: string): Promise<string>
  /** Deep-copy a gym template routine into a current member's gym plans (P36.5b) */
  cloneToGymMember(templateRoutineId: string, memberId: string): Promise<string>
  findById(id: string, targetUserId?: string | null): Promise<Routine | null>
  save(input: CreateRoutineInput): Promise<Routine>
  update(input: UpdateRoutineInput): Promise<Routine>
  delete(id: string, targetUserId?: string | null): Promise<void>
  assignToPlan(routineId: string, planId: string | null, targetUserId?: string | null): Promise<void>
}
