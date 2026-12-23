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
  /** P33.5 */
  is_trainer: boolean | null
  blocked: boolean | null
}

/** One row of `admin_get_coach(p_coach_id)` (P33.3) */
export interface AdminCoachDetailRow {
  coach_id: string
  email: string
  full_name: string | null
  is_trainer: boolean | null
  signed_up_at: string
  active_clients: number | null
  pending_invites: number | null
  client_plans: number | null
  templates: number | null
  plan_edits_last_30_days: number | null
  feedback_last_30_days: number | null
  last_activity_at: string | null
  /** P33.5 */
  blocked: boolean | null
  is_admin: boolean | null
}

/** One row of `admin_list_coach_clients(p_coach_id)` (P33.3) */
export interface AdminCoachClientRow {
  client_id: string
  email: string
  full_name: string | null
  linked_since: string
  workouts_last_30_days: number | null
  last_workout_at: string | null
}

/** One row of `admin_list_coach_subscriptions()` / `admin_set_coach_subscription(...)` (P33.4) */
export interface CoachSubscriptionRow {
  coach_id: string
  plan: string | null
  status: string
  paid_until: string | null
  note: string | null
  updated_at: string
}

/** admin_list_coach_requests (P35.1) */
export interface CoachAccessRequestRow {
  user_id: string
  email: string
  full_name: string | null
  requested_at: string
}

/** admin_list_organizations (P36.1) */
export interface AdminOrganizationRow {
  org_id: string
  name: string
  created_at: string
  owner_id: string | null
  owner_email: string | null
  owner_name: string | null
  coaches: number | null
  members: number | null
}

/** admin_create_coach_invite (P35.2) */
export interface CreatedCoachInviteRow {
  id: string
  code: string
  label: string | null
  created_at: string
  expires_at: string
}

/** admin_list_coach_invites (P35.2) */
export interface CoachInviteRow extends CreatedCoachInviteRow {
  status: string
  closed_at: string | null
  used_by: string | null
  used_by_email: string | null
  used_by_name: string | null
}

/** admin_list_link_tree (P39.1) */
export interface LinkTreeRowDto {
  kind: string
  link_id: string | null
  org_id: string | null
  org_name: string | null
  coach_id: string | null
  coach_email: string | null
  coach_name: string | null
  person_id: string | null
  person_email: string | null
  person_name: string | null
  invite_email: string | null
  linked_on: string
  person_is_trainer: boolean | null
  person_trainer_revoked: boolean | null
  person_blocked: boolean | null
  /** P39.4; absent before that migration */
  person_is_admin?: boolean | null
}
