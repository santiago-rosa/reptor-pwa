import type { IPlanRepository } from '../repositories/IPlanRepository'
import type { IRoutineRepository } from '../repositories/IRoutineRepository'
import { AppError } from '@/domain/errors'

export type CloneResult =
  | { clientId: string; ok: true; newId: string }
  | { clientId: string; ok: false; error: string }

type CloneOne = (templateId: string, clientId: string) => Promise<string>

/**
 * Copy one template to each client, one independent (atomic) copy per client, so a
 * failure for one client (e.g. they just unlinked) doesn't block the others.
 */
export async function cloneToEach(clone: CloneOne, templateId: string, clientIds: string[]): Promise<CloneResult[]> {
  const unique = [...new Set(clientIds)]
  if (!templateId) throw new Error('A template is required')
  if (unique.length === 0) throw new AppError('chooseClient', 'Choose at least one client')

  const results: CloneResult[] = []
  for (const clientId of unique) {
    try {
      results.push({ clientId, ok: true, newId: await clone(templateId, clientId) })
    } catch (err) {
      results.push({ clientId, ok: false, error: err instanceof Error ? err.message : 'Could not assign' })
    }
  }
  return results
}

/** Deep-copy a template plan (with its routines and exercises) to one or more clients. */
export class ClonePlanToClients {
  private readonly planRepository: IPlanRepository

  constructor(planRepository: IPlanRepository) {
    this.planRepository = planRepository
  }

  execute(templatePlanId: string, clientIds: string[]): Promise<CloneResult[]> {
    return cloneToEach((id, clientId) => this.planRepository.cloneToClient(id, clientId), templatePlanId, clientIds)
  }
}

/** Deep-copy a template routine (with its exercises) to one or more clients, as a loose routine. */
export class CloneRoutineToClients {
  private readonly routineRepository: IRoutineRepository

  constructor(routineRepository: IRoutineRepository) {
    this.routineRepository = routineRepository
  }

  execute(templateRoutineId: string, clientIds: string[]): Promise<CloneResult[]> {
    return cloneToEach((id, clientId) => this.routineRepository.cloneToClient(id, clientId), templateRoutineId, clientIds)
  }
}
