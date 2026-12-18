/** public.organizations (P36.1) */
export interface OrganizationRow {
  id: string
  name: string
  logo_path: string | null
}

/** public.organization_members with its gym embedded */
export interface OrganizationMembershipRow {
  role: string
  joined_at: string
  organizations: OrganizationRow | null
}

/** public.organization_invites (P36.2) */
export interface OrganizationInviteRow {
  id: string
  org_id: string
  role: string
  code: string
  expires_at: string | null
}

/** get_organization_invite(p_code) (P36.2) */
export interface OrganizationInviteLookupRow {
  org_id: string
  org_name: string
  role: string
  usable: boolean | null
  my_role: string | null
  coach_access_revoked: boolean | null
}

/** organization_members with the person's profile embedded (P36.2) */
export interface OrganizationPersonRow {
  user_id: string
  role: string
  joined_at: string
  profiles: { email: string; full_name: string | null } | null
}

/** get_organization_member_activity(p_org) (P36.7a) */
export interface GymMemberActivityRow {
  user_id: string
  joined_at: string
  last_workout_at: string | null
  workouts_7d: number | null
  workouts_30d: number | null
}

/** list_organization_actions(p_org, p_limit) (P36.7a) */
export interface GymActionRow {
  id: number
  action: string
  detail: string | null
  created_at: string
  actor_id: string | null
  actor_name: string | null
  target_id: string | null
  target_name: string | null
}
