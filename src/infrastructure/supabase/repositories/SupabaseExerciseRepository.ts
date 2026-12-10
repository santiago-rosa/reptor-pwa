import type { SupabaseClient } from '@supabase/supabase-js'
import type { Exercise, MuscleGroup, Equipment, ExerciseCategory } from '@/domain/entities/Exercise'
import type { IExerciseRepository, NewExerciseInput } from '@/domain/repositories/IExerciseRepository'
import type { ExerciseRow } from '../types/ExerciseRow'
import { AppError } from '@/domain/errors'

export class SupabaseExerciseRepository implements IExerciseRepository {
  private readonly client: SupabaseClient

  constructor(client: SupabaseClient) {
    this.client = client
  }

  async findAll(): Promise<Exercise[]> {
    const { data, error } = await this.client
      .from('exercises')
      .select('*')
      .order('name', { ascending: true })

    if (error) {
      throw new Error(`Failed to fetch exercises: ${error.message}`)
    }

    return ((data ?? []) as ExerciseRow[]).map((row) => this.toDomain(row))
  }

  async create(input: NewExerciseInput): Promise<Exercise> {
    // created_by is never sent: the database makes the caller the owner
    const { data, error } = await this.client
      .from('exercises')
      .insert({
        name: input.name,
        muscle_groups: input.muscleGroups,
        equipment: input.equipment,
        category: input.category,
      })
      .select('*')
      .single()

    if (error) {
      if (error.code === '23505') {
        throw new AppError('exerciseNameTaken', `You already have an exercise called "${input.name}"`, { name: input.name })
      }
      throw new Error(`Failed to create exercise: ${error.message}`)
    }
    return this.toDomain(data as ExerciseRow)
  }

  private toDomain(row: ExerciseRow): Exercise {
    return {
      id: row.id,
      name: row.name,
      ...(row.name_en ? { nameEn: row.name_en } : {}),
      ...(row.name_es ? { nameEs: row.name_es } : {}),
      muscleGroups: (row.muscle_groups ?? []) as MuscleGroup[],
      equipment: row.equipment as Equipment,
      category: (row.category ?? undefined) as ExerciseCategory | undefined,
      createdBy: row.created_by ?? null,
      archivedAt: row.archived_at ?? null,
    }
  }
}
