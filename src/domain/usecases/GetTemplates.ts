import type { Plan } from '../entities/Plan'
import type { Routine } from '../entities/Routine'
import type { IPlanRepository } from '../repositories/IPlanRepository'
import type { IRoutineRepository } from '../repositories/IRoutineRepository'

export interface TemplateLibrary {
  plans: Plan[]
  routines: Routine[]
}

/** The signed-in trainer's template plans and routines; with `orgId`, a gym's own (P36.5b). */
export class GetTemplates {
  private readonly planRepository: IPlanRepository
  private readonly routineRepository: IRoutineRepository

  constructor(planRepository: IPlanRepository, routineRepository: IRoutineRepository) {
    this.planRepository = planRepository
    this.routineRepository = routineRepository
  }

  async execute(orgId?: string): Promise<TemplateLibrary> {
    const [plans, routines] = await Promise.all(
      orgId
        ? [this.planRepository.findTemplates(orgId), this.routineRepository.findTemplates(orgId)]
        : [this.planRepository.findTemplates(), this.routineRepository.findTemplates()],
    )
    return { plans, routines }
  }
}
