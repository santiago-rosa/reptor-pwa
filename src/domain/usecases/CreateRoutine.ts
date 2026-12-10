import { normalizeExerciseTarget, normalizeRoutineNotes, type Routine } from '../entities/Routine'
import { normalizeSupersetGroups } from '../entities/Superset'
import type { IRoutineRepository, CreateRoutineInput } from '../repositories/IRoutineRepository'
import { AppError } from '@/domain/errors'

export class CreateRoutine {
  private readonly routineRepository: IRoutineRepository

  constructor(routineRepository: IRoutineRepository) {
    this.routineRepository = routineRepository
  }

  async execute(input: CreateRoutineInput): Promise<Routine> {
    if (!input.name.trim()) {
      throw new AppError('routineNameRequired', 'Routine name is required')
    }
    return this.routineRepository.save({
      ...input,
      notes: normalizeRoutineNotes(input.notes),
      exercises: normalizeSupersetGroups(input.exercises).map((ex) => normalizeExerciseTarget({ ...ex, notes: normalizeRoutineNotes(ex.notes) })),
    })
  }
}
