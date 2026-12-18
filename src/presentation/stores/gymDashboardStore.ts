import { create } from 'zustand'
import type { GymAction, GymMemberActivity } from '@/domain/entities/Organization'
import type { PendingReview } from '@/domain/entities/PendingReview'
import { GetGymMemberActivity } from '@/domain/usecases/GetGymMemberActivity'
import { GetGymActionLog } from '@/domain/usecases/GetGymActionLog'
import { GetPendingReviews } from '@/domain/usecases/GetPendingReviews'
import { SupabaseOrganizationRepository } from '@/infrastructure/supabase/repositories/SupabaseOrganizationRepository'
import { SupabaseWorkoutSessionRepository } from '@/infrastructure/supabase/repositories/SupabaseWorkoutSessionRepository'
import { supabase } from '@/infrastructure/supabase/client'

/**
 * One gym's dashboard (P36.7a): how its current members are training, their workouts waiting for
 * feedback, and (owner only) the action log. Online-only, never persisted, cleared on sign-out.
 */
export interface GymDashboardState {
  orgId: string | null
  /** Null until loaded */
  activity: GymMemberActivity[] | null
  pendingReviews: PendingReview[]
  error: string | null
  log: GymAction[] | null
  logError: string | null
  fetch: (orgId: string) => Promise<void>
  fetchLog: (orgId: string) => Promise<void>
  reset: () => void
}

export interface GymDashboardUseCases {
  getMemberActivity: GetGymMemberActivity
  getPendingReviews: GetPendingReviews
  getActionLog: GetGymActionLog
}

const initialState = { orgId: null, activity: null, pendingReviews: [], error: null, log: null, logError: null }

const message = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback)

export const createGymDashboardStore = (usecases: GymDashboardUseCases) => {
  // Answers after a sign-out, or for a gym no longer open, are dropped
  let generation = 0
  return create<GymDashboardState>()((set, get) => {
    const switchTo = (orgId: string) => {
      if (get().orgId !== orgId) set({ ...initialState, orgId })
    }
    const current = (mine: number, orgId: string) => mine === generation && get().orgId === orgId

    return {
      ...initialState,

      fetch: async (orgId) => {
        switchTo(orgId)
        const mine = generation
        set({ error: null })
        let activity: GymMemberActivity[]
        try {
          activity = await usecases.getMemberActivity.execute(orgId)
        } catch (err) {
          if (current(mine, orgId)) set({ error: message(err, 'Failed to load the dashboard') })
          return
        }
        if (!current(mine, orgId)) return
        set({ activity })
        // Current members only (the activity list), so an ex-member's older history stays out.
        // A failure here leaves the list empty, never the dashboard (like P30.2).
        try {
          const pendingReviews = await usecases.getPendingReviews.forAthletes(activity.map((a) => a.userId))
          if (current(mine, orgId)) set({ pendingReviews })
        } catch {
          if (current(mine, orgId)) set({ pendingReviews: [] })
        }
      },

      fetchLog: async (orgId) => {
        switchTo(orgId)
        const mine = generation
        set({ logError: null })
        try {
          const log = await usecases.getActionLog.execute(orgId)
          if (current(mine, orgId)) set({ log })
        } catch (err) {
          if (current(mine, orgId)) set({ logError: message(err, 'Failed to load the activity log') })
        }
      },

      reset: () => {
        generation++
        set({ ...initialState })
      },
    }
  })
}

const orgRepo = new SupabaseOrganizationRepository(supabase)
export const useGymDashboardStore = createGymDashboardStore({
  getMemberActivity: new GetGymMemberActivity(orgRepo),
  getPendingReviews: new GetPendingReviews(new SupabaseWorkoutSessionRepository(supabase)),
  getActionLog: new GetGymActionLog(orgRepo),
})
