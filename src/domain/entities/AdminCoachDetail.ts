/** One coach as the admin sees them (P33.3). Counts and dates only, never workout or plan contents. */
export interface AdminCoachProfile {
  id: string
  email: string
  fullName: string | null
  /** False when Trainer Mode is off (revoked by the admin, P33.5) */
  isTrainer: boolean
  /** Blocked by the admin: can't sign in (P33.5) */
  blocked: boolean
  /** An admin account can't be blocked */
  isAdmin: boolean
  signedUpAt: string
  activeClients: number
  pendingInvites: number
  /** Plans they wrote for a client, current or former */
  clientPlans: number
  /** Template plans plus template routines outside a plan */
  templates: number
  /** Client plans, routines and templates changed in the last 30 days */
  planEditsLast30Days: number
  feedbackLast30Days: number
  lastActivityAt: string | null
}

/** One of the coach's active clients */
export interface AdminCoachClient {
  id: string
  email: string
  fullName: string | null
  /** When the link became active */
  linkedSince: string
  workoutsLast30Days: number
  lastWorkoutAt: string | null
}

export interface AdminCoachDetail {
  coach: AdminCoachProfile
  clients: AdminCoachClient[]
}
