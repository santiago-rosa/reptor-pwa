import type { CreatorEmbed } from '../currentUser'

export interface RoutineExerciseRow {
  id: string
  routine_id: string
  exercise_id: string
  order_index: number
  sets: number
  reps_min: number
  reps_max?: number | null
  notes?: string | null
  superset_group?: number | null
  target_seconds?: number | null
  exercises?: { name: string; name_es?: string | null } | null
}

export interface RoutineRow {
  id: string
  name: string
  plan_id?: string | null
  user_id?: string | null
  created_by?: string | null
  is_template?: boolean | null
  /** P36.4a */
  org_id?: string | null
  organization?: { name: string } | null
  notes?: string | null
  creator?: CreatorEmbed | null
  created_at?: string | null
  updated_at?: string | null
}

export interface JoinedRoutineRow extends RoutineRow {
  routine_exercises?: RoutineExerciseRow[] | null
}
