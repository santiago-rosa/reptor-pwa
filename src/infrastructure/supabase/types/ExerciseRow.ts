export interface ExerciseRow {
  id: string
  name: string
  name_en?: string | null
  name_es?: string | null
  muscle_groups: string[] | null
  equipment: string
  category?: string | null
  /** null for catalog rows (P23.1) */
  created_by?: string | null
  archived_at?: string | null
  created_at?: string | null
}
