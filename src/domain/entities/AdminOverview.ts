/** Headline numbers for the app owner's admin overview (P33.1). Counts only, never contents. */
export interface AdminOverview {
  totalUsers: number
  totalCoaches: number
  /** Active coach↔client links (a client with two coaches counts twice) */
  activeLinks: number
  pendingInvites: number
  signupsLast7Days: number
  workoutsLast7Days: number
  /** Distinct users who finished a workout in the last 7 days */
  activeAthletesLast7Days: number
}
