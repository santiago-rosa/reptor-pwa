/**
 * Activity summary for one of a trainer's active clients. A workout is a finished session,
 * dated by when it started; volume is Σ weight × reps of completed sets (P19.3).
 */
export interface ClientActivityStats {
  clientId: string
  lastWorkoutAt: string | Date | null
  workoutsLast7Days: number
  /** Total kg lifted (completed sets) in workouts from the last 7 days */
  volumeLast7Days: number
  plansCount: number
}
