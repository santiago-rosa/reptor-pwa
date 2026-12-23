export interface ProfileRow {
  id: string
  email: string
  full_name: string | null
  is_trainer: boolean
  created_at?: string | null
  updated_at?: string | null
}

/** get_coach_invite (P35.2) */
export interface CoachInviteLookupRow {
  status: string
  used_by_me: boolean | null
  already_coach: boolean | null
  coach_access_revoked: boolean | null
}
