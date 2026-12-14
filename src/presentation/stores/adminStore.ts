import { create } from 'zustand'
import type { AdminCoach } from '@/domain/entities/AdminCoach'
import type { AdminCoachDetail } from '@/domain/entities/AdminCoachDetail'
import type { AdminOverview } from '@/domain/entities/AdminOverview'
import { CheckAdminAccess } from '@/domain/usecases/CheckAdminAccess'
import { GetAdminOverview } from '@/domain/usecases/GetAdminOverview'
import { ListAdminCoaches } from '@/domain/usecases/ListAdminCoaches'
import { GetAdminCoachDetail } from '@/domain/usecases/GetAdminCoachDetail'
import { SupabaseAdminRepository } from '@/infrastructure/supabase/repositories/SupabaseAdminRepository'
import { supabase } from '@/infrastructure/supabase/client'

/**
 * Admin mode (P33.1). Online-only and never persisted; cleared on sign-out (`resetUserStores`).
 * `isAdmin` is null until asked. It only shapes the UI: every admin read is refused by the database
 * for anyone who isn't in `app_admins`.
 */
export interface AdminState {
  isAdmin: boolean | null
  overview: AdminOverview | null
  loading: boolean
  error: string | null
  /** Every coach (P33.2); null until loaded */
  coaches: AdminCoach[] | null
  coachesLoading: boolean
  coachesError: string | null
  /** The coach open in the detail page (P33.3); `detail` null with no error means "no such account" */
  coachDetail: { coachId: string; detail: AdminCoachDetail | null } | null
  coachDetailLoading: boolean
  coachDetailError: string | null
  /** Asks the database once per session (or again with `force`). A failure counts as "not admin". */
  checkAccess: (force?: boolean) => Promise<boolean>
  fetchOverview: () => Promise<void>
  fetchCoaches: () => Promise<void>
  fetchCoachDetail: (coachId: string) => Promise<void>
  reset: () => void
}

export interface AdminUseCases {
  checkAdminAccess: CheckAdminAccess
  getAdminOverview: GetAdminOverview
  listAdminCoaches: ListAdminCoaches
  getAdminCoachDetail: GetAdminCoachDetail
}

const initialState = {
  isAdmin: null,
  overview: null,
  loading: false,
  error: null,
  coaches: null,
  coachesLoading: false,
  coachesError: null,
  coachDetail: null,
  coachDetailLoading: false,
  coachDetailError: null,
}

export const createAdminStore = (usecases: AdminUseCases) => {
  let inFlight: Promise<boolean> | null = null
  let latestCoachId: string | null = null
  return create<AdminState>()((set, get) => ({
    ...initialState,

    checkAccess: (force = false) => {
      const known = get().isAdmin
      if (!force && known !== null) return Promise.resolve(known)
      inFlight ??= usecases.checkAdminAccess
        .execute()
        .catch(() => false)
        .then((isAdmin) => {
          set({ isAdmin })
          return isAdmin
        })
        .finally(() => {
          inFlight = null
        })
      return inFlight
    },

    fetchOverview: async () => {
      set({ loading: true, error: null })
      try {
        const overview = await usecases.getAdminOverview.execute()
        set({ overview, loading: false })
      } catch (err) {
        set({ loading: false, error: err instanceof Error ? err.message : 'Failed to load the overview' })
      }
    },

    fetchCoaches: async () => {
      set({ coachesLoading: true, coachesError: null })
      try {
        const coaches = await usecases.listAdminCoaches.execute()
        set({ coaches, coachesLoading: false })
      } catch (err) {
        set({ coachesLoading: false, coachesError: err instanceof Error ? err.message : 'Failed to load the coaches' })
      }
    },

    fetchCoachDetail: async (coachId) => {
      latestCoachId = coachId
      // Another coach's data never shows while this one loads
      if (get().coachDetail?.coachId !== coachId) set({ coachDetail: null })
      set({ coachDetailLoading: true, coachDetailError: null })
      try {
        const detail = await usecases.getAdminCoachDetail.execute(coachId)
        // A slower answer for a coach the admin already left is dropped
        if (latestCoachId !== coachId) return
        set({ coachDetail: { coachId, detail }, coachDetailLoading: false })
      } catch (err) {
        if (latestCoachId !== coachId) return
        set({ coachDetailLoading: false, coachDetailError: err instanceof Error ? err.message : 'Failed to load the coach' })
      }
    },

    reset: () => {
      inFlight = null
      latestCoachId = null
      set({ ...initialState })
    },
  }))
}

const repo = new SupabaseAdminRepository(supabase)
export const useAdminStore = createAdminStore({
  checkAdminAccess: new CheckAdminAccess(repo),
  getAdminOverview: new GetAdminOverview(repo),
  listAdminCoaches: new ListAdminCoaches(repo),
  getAdminCoachDetail: new GetAdminCoachDetail(repo),
})
