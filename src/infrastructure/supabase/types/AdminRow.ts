/** One row of `admin_get_overview()` (P33.1) */
export interface AdminOverviewRow {
  total_users: number | null
  total_coaches: number | null
  active_links: number | null
  pending_invites: number | null
  signups_last_7_days: number | null
  workouts_last_7_days: number | null
  active_athletes_last_7_days: number | null
}

/** One row of `admin_list_coaches()` (P33.2) */
export interface AdminCoachRow {
  coach_id: string
  email: string
  full_name: string | null
  signed_up_at: string
  active_clients: number | null
  pending_invites: number | null
  last_activity_at: string | null
}
