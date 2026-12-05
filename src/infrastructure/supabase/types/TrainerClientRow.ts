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
  ended_at?: string | null
  created_at?: string | null
  updated_at?: string | null
  trainer?: LinkedProfileEmbed | null
  client?: LinkedProfileEmbed | null
}

export interface PendingInviteRow {
  id: string
  trainer_id: string
  trainer_name: string | null
  trainer_email: string | null
  created_at?: string | null
}

export interface InviteLookupRow {
  id: string
  trainer_id: string
  trainer_name: string | null
  trainer_email: string | null
  status: 'pending' | 'active' | 'archived'
  requires_email: boolean
  email_matches: boolean
  is_own_invite: boolean
}

export interface ClientStatsRow {
  client_id: string
  last_workout_at: string | null
  workouts_last_7_days: number
  plans_count: number
  /** Postgres numeric; PostgREST may send it as a string */
  volume_last_7_days?: number | string | null
}
