export interface LinkedProfileEmbed {
  full_name: string | null
  email: string | null
}

export interface TrainerClientRow {
  id: string
  trainer_id: string
  client_id: string | null
  invite_email: string | null
  invite_code: string
  status: 'pending' | 'active' | 'archived'
  created_at?: string | null
  updated_at?: string | null
  trainer?: LinkedProfileEmbed | null
  client?: LinkedProfileEmbed | null
}
