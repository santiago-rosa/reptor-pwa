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
