import type { IPlanRepository } from '../repositories/IPlanRepository'
import type { IRoutineRepository } from '../repositories/IRoutineRepository'
import { cloneToEach, type CloneResult } from './CloneTemplateToClients'

/**
 * Deep-copy a gym template plan (with its routines and exercises) into one or more current members'
 * gym plans (P36.5b); one independent copy per member, like the personal assign.
 */
export class CloneGymPlanToMembers {
  private readonly planRepository: IPlanRepository

  constructor(planRepository: IPlanRepository) {
    this.planRepository = planRepository
  }

  execute(templatePlanId: string, memberIds: string[]): Promise<CloneResult[]> {
    return cloneToEach((id, memberId) => this.planRepository.cloneToGymMember(id, memberId), templatePlanId, memberIds)
  }
}

/** Deep-copy a gym template routine into one or more members' gym plans, as a loose routine (P36.5b). */
export class CloneGymRoutineToMembers {
  private readonly routineRepository: IRoutineRepository

  constructor(routineRepository: IRoutineRepository) {
    this.routineRepository = routineRepository
  }

  execute(templateRoutineId: string, memberIds: string[]): Promise<CloneResult[]> {
    return cloneToEach((id, memberId) => this.routineRepository.cloneToGymMember(id, memberId), templateRoutineId, memberIds)
  }
}
