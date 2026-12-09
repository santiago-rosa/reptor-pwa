import type { Exercise } from '../entities/Exercise'

/** A custom exercise to store. The database makes the caller its owner (never sent). */
export interface NewExerciseInput {
  name: string
  muscleGroups: string[]
  equipment: string
  category: string
}

export interface IExerciseRepository {
  /** The catalog plus every custom exercise the caller may read (RLS), archived ones included */
  findAll(): Promise<Exercise[]>
  create(input: NewExerciseInput): Promise<Exercise>
}
