import type { Plan } from '../entities/Plan'

export interface CreatePlanInput {
  name: string
  /** Owner of the new plan; defaults to the authenticated user */
  userId?: string | null
  /** Create it as one of the signed-in trainer's templates (always in their own account) */
  isTemplate?: boolean
  /** A gym plan for a gym member (P36.4b); only the gym's staff may create one */
  orgId?: string | null
}

export interface UpdatePlanInput {
  id: string
  name: string
  /** Owner of the plan being updated; defaults to the authenticated user */
  targetUserId?: string
}

/**
 * `targetUserId` lets a trainer act on a linked client's data. When omitted,
 * the authenticated user is assumed. Authorization is enforced by the database.
 */
export interface IPlanRepository {
  /**
   * Library plans (never templates). A coach reading a client gets personal plans only; with
   * `orgId`, a gym's staff read a member's gym plans in that gym (P36.4b).
   */
  findAll(targetUserId?: string, orgId?: string): Promise<Plan[]>
  /** The signed-in trainer's template plans */
  findTemplates(): Promise<Plan[]>
  /** Deep-copy a template plan (with its routines) into a client's account; returns the new plan id */
  cloneToClient(templatePlanId: string, clientId: string): Promise<string>
  findById?(id: string, targetUserId?: string): Promise<Plan | null>
  save(input: CreatePlanInput): Promise<Plan>
  update(input: UpdatePlanInput): Promise<Plan>
  delete(id: string, targetUserId?: string): Promise<void>
}
