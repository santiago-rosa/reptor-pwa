export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'quadriceps'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'abs'
  | 'core'
  | 'cardio'
  | 'full_body'
  | (string & {})

export type Equipment =
  | 'barbell'
  | 'dumbbell'
  | 'cable'
  | 'machine'
  | 'bodyweight'
  | 'kettlebell'
  | 'smith_machine'
  | 'band'
  | 'other'
  | (string & {})

export type ExerciseCategory =
  | 'strength'
  | 'hypertrophy'
  | 'endurance'
  | 'cardio'
  | 'olympic'
  | 'warmup'
  | 'other'
  | (string & {})

export interface Exercise {
  id: string
  name: string
  nameEn?: string
  nameEs?: string
  muscleGroups: MuscleGroup[]
  equipment: Equipment
  category?: ExerciseCategory
  /** Who created it (P23.1); null or missing for a catalog exercise */
  createdBy?: string | null
  /** Set when the owner archived it: hidden from the picker, still shown wherever it was used */
  archivedAt?: string | null
}

export const isCustomExercise = (exercise: Pick<Exercise, 'createdBy'>): boolean => !!exercise.createdBy

/**
 * Muscle groups offered when creating an exercise. Catalog rows store the slug plus a bilingual
 * label (the picker groups by the label), so a custom exercise stores both too.
 */
export const MUSCLE_GROUP_OPTIONS = [
  { value: 'chest', label: 'Chest', groupLabel: 'Pecho / Chest' },
  { value: 'back', label: 'Back', groupLabel: 'Espalda / Back' },
  { value: 'shoulders', label: 'Shoulders', groupLabel: 'Hombros / Shoulders' },
  { value: 'biceps', label: 'Biceps', groupLabel: 'Bíceps / Biceps' },
  { value: 'triceps', label: 'Triceps', groupLabel: 'Tríceps / Triceps' },
  { value: 'forearms', label: 'Forearms', groupLabel: 'Antebrazos / Forearms' },
  { value: 'traps', label: 'Traps', groupLabel: 'Trapecio / Traps' },
  { value: 'core', label: 'Abs & core', groupLabel: 'Abdomen y Core / Abs & Core' },
  { value: 'quadriceps', label: 'Quadriceps', groupLabel: 'Cuádriceps / Quadriceps' },
  { value: 'hamstrings', label: 'Hamstrings', groupLabel: 'Isquiotibiales / Hamstrings' },
  { value: 'glutes', label: 'Glutes', groupLabel: 'Glúteos / Glutes' },
  { value: 'adductors', label: 'Adductors', groupLabel: 'Aductores / Adductors' },
  { value: 'calves', label: 'Calves', groupLabel: 'Pantorrillas / Calves' },
  { value: 'full_body', label: 'Full body & cardio', groupLabel: 'Cuerpo Completo y Cardio / Full Body & Cardio' },
] as const

export const EQUIPMENT_OPTIONS = [
  { value: 'barbell', label: 'Barbell' },
  { value: 'dumbbell', label: 'Dumbbell' },
  { value: 'machine', label: 'Machine' },
  { value: 'cable', label: 'Cable' },
  { value: 'smith_machine', label: 'Smith machine' },
  { value: 'kettlebell', label: 'Kettlebell' },
  { value: 'band', label: 'Band' },
  { value: 'bodyweight', label: 'Bodyweight' },
  { value: 'other', label: 'Other' },
] as const

export const EXERCISE_NAME_MAX_LENGTH = 100
