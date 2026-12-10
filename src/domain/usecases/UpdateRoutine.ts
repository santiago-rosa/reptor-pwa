import { normalizeExerciseTarget, normalizeRoutineNotes, type Routine } from '../entities/Routine'
import { normalizeSupersetGroups } from '../entities/Superset'
import type { IRoutineRepository, UpdateRoutineInput } from '../repositories/IRoutineRepository'
import { AppError } from '@/domain/errors'

export class UpdateRoutine {
  private readonly routineRepository: IRoutineRepository

  constructor(routineRepository: IRoutineRepository) {
    this.routineRepository = routineRepository
  }

  async execute(input: UpdateRoutineInput): Promise<Routine> {
    if (input.name !== undefined && !input.name.trim()) {
      throw new AppError('routineNameRequired', 'Routine name cannot be empty')
    }
    return this.routineRepository.update({
      ...input,
      // undefined keeps the stored notes; anything else is cleaned (blank clears them)
      ...(input.notes !== undefined ? { notes: normalizeRoutineNotes(input.notes) } : {}),
      ...(input.exercises
        ? { exercises: normalizeSupersetGroups(input.exercises).map((ex) => normalizeExerciseTarget({ ...ex, notes: normalizeRoutineNotes(ex.notes) })) }
        : {}),
    })
  }
}
