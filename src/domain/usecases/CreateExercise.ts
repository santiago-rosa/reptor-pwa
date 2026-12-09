import {
  EQUIPMENT_OPTIONS,
  EXERCISE_NAME_MAX_LENGTH,
  MUSCLE_GROUP_OPTIONS,
  type Exercise,
} from '../entities/Exercise'
import type { IExerciseRepository } from '../repositories/IExerciseRepository'

export interface CreateExerciseInput {
  name: string
  /** A MUSCLE_GROUP_OPTIONS value */
  muscleGroup: string
  /** An EQUIPMENT_OPTIONS value */
  equipment: string
}

/** Creates a custom exercise owned by the signed-in user (P23.2). */
export class CreateExercise {
  private readonly repository: IExerciseRepository

  constructor(repository: IExerciseRepository) {
    this.repository = repository
  }

  async execute(input: CreateExerciseInput): Promise<Exercise> {
    const name = input.name.trim().replace(/\s+/g, ' ')
    if (!name) throw new Error('Give the exercise a name')
    if (name.length > EXERCISE_NAME_MAX_LENGTH) {
      throw new Error(`Keep the name under ${EXERCISE_NAME_MAX_LENGTH} characters`)
    }
    const group = MUSCLE_GROUP_OPTIONS.find((g) => g.value === input.muscleGroup)
    if (!group) throw new Error('Choose a muscle group')
    if (!EQUIPMENT_OPTIONS.some((e) => e.value === input.equipment)) throw new Error('Choose the equipment')

    return this.repository.create({
      name,
      muscleGroups: [group.value, group.groupLabel],
      equipment: input.equipment,
      category: group.value === 'full_body' ? 'cardio' : 'strength',
    })
  }
}
