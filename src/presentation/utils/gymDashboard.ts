import { GYM_QUIET_DAYS, type GymMemberActivity } from '@/domain/entities/Organization'

/** How many members the dashboard's recent activity list shows */
export const GYM_RECENT_LIMIT = 8

export interface GymDashboardSummary {
  members: number
  /** Finished workouts started in the last 7 days, across members */
  workoutsThisWeek: number
  /** Members with at least one of them */
  activeThisWeek: number
  /** No finished workout for GYM_QUIET_DAYS days (counting from joining for a member with none); longest first */
  quiet: GymMemberActivity[]
  /** Members by their latest workout, newest first */
  recent: GymMemberActivity[]
}

const time = (iso: string) => new Date(iso).getTime()

/** Shapes a gym's member activity (P36.7a) for the dashboard. Plain inputs, so it's easy to test. */
export function summarizeGymActivity(activity: GymMemberActivity[], now = new Date()): GymDashboardSummary {
  const quietBefore = now.getTime() - GYM_QUIET_DAYS * 86_400_000
  const lastSeen = (a: GymMemberActivity) => time(a.lastWorkoutAt ?? a.joinedAt)
  return {
    members: activity.length,
    workoutsThisWeek: activity.reduce((sum, a) => sum + a.workouts7d, 0),
    activeThisWeek: activity.filter((a) => a.workouts7d > 0).length,
    quiet: activity.filter((a) => lastSeen(a) < quietBefore).sort((a, b) => lastSeen(a) - lastSeen(b)),
    recent: activity
      .filter((a) => a.lastWorkoutAt)
      .sort((a, b) => time(b.lastWorkoutAt!) - time(a.lastWorkoutAt!))
      .slice(0, GYM_RECENT_LIMIT),
  }
}
