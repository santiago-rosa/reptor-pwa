/** Activity summary for one of a trainer's active clients. */
export interface ClientActivityStats {
  clientId: string
  lastWorkoutAt: string | Date | null
  workoutsLast7Days: number
  plansCount: number
}
