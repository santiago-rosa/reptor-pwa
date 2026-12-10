import type { CreatorEmbed } from '../currentUser'

export interface SessionSetRow {
  id: string
  session_exercise_id: string
  set_number: number
  weight_kg: number
  reps: number
  rpe?: number | null
  /** 'normal' | 'warmup' | 'failure' | 'drop' (P24.1) */
  set_type?: string | null
  duration_seconds?: number | null
  is_completed: boolean
  created_at?: string | null
}

export interface SessionExerciseRow {
  id: string
  session_id: string
  exercise_id: string
  order_index: number
  /** P24.2; null = standalone */
  superset_group?: number | null
  /** The athlete's note (P24.3) */
  notes?: string | null
  created_at?: string | null
  exercises?: { name: string; name_es?: string | null } | null
  session_sets?: SessionSetRow[] | null
}

export interface WorkoutSessionRow {
  id: string
  title: string
  routine_id?: string | null
  user_id?: string | null
  started_at: string
  finished_at?: string | null
  trainer_feedback?: string | null
  reviewed_at?: string | null
  reviewed_by?: string | null
  /** 1-5 "How did you feel?" (P24.4) */
  feeling?: number | null
  feeling_note?: string | null
  /** Set by edit_finished_session (P24.5) */
  edited_at?: string | null
  created_at?: string | null
  updated_at?: string | null
}

export interface JoinedWorkoutSessionRow extends WorkoutSessionRow {
  session_exercises?: SessionExerciseRow[] | null
  /** The reviewing coach's profile (P20.2), when the reader may see it */
  reviewer?: CreatorEmbed | null
}
