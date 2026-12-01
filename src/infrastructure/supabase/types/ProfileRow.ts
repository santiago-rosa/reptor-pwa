export interface ProfileRow {
  id: string
  email: string
  full_name: string | null
  is_trainer: boolean
  created_at?: string | null
  updated_at?: string | null
}
