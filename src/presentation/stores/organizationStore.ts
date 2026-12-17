import { create } from 'zustand'
import type { OrganizationMembership } from '@/domain/entities/Organization'
import { GetMyOrganizations } from '@/domain/usecases/GetMyOrganizations'
import { SupabaseOrganizationRepository } from '@/infrastructure/supabase/repositories/SupabaseOrganizationRepository'
import { supabase } from '@/infrastructure/supabase/client'

/**
 * The signed-in user's gyms (Epic 36). Online-only and never persisted for now; cleared on
 * sign-out (`resetUserStores`). Null until loaded. Only the app admin creates gyms (adminStore).
 */
export interface OrganizationState {
  memberships: OrganizationMembership[] | null
  error: string | null
  fetch: () => Promise<void>
  reset: () => void
}

export interface OrganizationUseCases {
  getMyOrganizations: GetMyOrganizations
}

const initialState = { memberships: null, error: null }

export const createOrganizationStore = (usecases: OrganizationUseCases) => {
  let generation = 0
  return create<OrganizationState>()((set) => ({
    ...initialState,

    fetch: async () => {
      const mine = ++generation
      set({ error: null })
      try {
        const memberships = await usecases.getMyOrganizations.execute()
        if (mine === generation) set({ memberships })
      } catch (err) {
        if (mine === generation) set({ error: err instanceof Error ? err.message : 'Failed to load your gyms' })
      }
    },

    reset: () => {
      generation++
      set({ ...initialState })
    },
  }))
}

const repo = new SupabaseOrganizationRepository(supabase)
export const useOrganizationStore = createOrganizationStore({
  getMyOrganizations: new GetMyOrganizations(repo),
})
