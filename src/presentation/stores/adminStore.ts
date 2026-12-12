import { create } from 'zustand'
import type { AdminOverview } from '@/domain/entities/AdminOverview'
import { CheckAdminAccess } from '@/domain/usecases/CheckAdminAccess'
import { GetAdminOverview } from '@/domain/usecases/GetAdminOverview'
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
  /** Asks the database once per session (or again with `force`). A failure counts as "not admin". */
  checkAccess: (force?: boolean) => Promise<boolean>
  fetchOverview: () => Promise<void>
  reset: () => void
}

export interface AdminUseCases {
  checkAdminAccess: CheckAdminAccess
  getAdminOverview: GetAdminOverview
}

const initialState = { isAdmin: null, overview: null, loading: false, error: null }

export const createAdminStore = (usecases: AdminUseCases) => {
  let inFlight: Promise<boolean> | null = null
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

    reset: () => {
      inFlight = null
      set({ ...initialState })
    },
  }))
}

const repo = new SupabaseAdminRepository(supabase)
export const useAdminStore = createAdminStore({
  checkAdminAccess: new CheckAdminAccess(repo),
  getAdminOverview: new GetAdminOverview(repo),
})
