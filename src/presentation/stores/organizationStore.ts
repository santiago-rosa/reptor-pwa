import { create } from 'zustand'
import type { OrganizationMembership } from '@/domain/entities/Organization'
import { GetMyOrganizations } from '@/domain/usecases/GetMyOrganizations'
import { CanCreateOrganization } from '@/domain/usecases/CanCreateOrganization'
import { CreateOrganization } from '@/domain/usecases/CreateOrganization'
import { SupabaseOrganizationRepository } from '@/infrastructure/supabase/repositories/SupabaseOrganizationRepository'
import { supabase } from '@/infrastructure/supabase/client'

/**
 * The signed-in user's gyms (Epic 36). Online-only and never persisted for now; cleared on
 * sign-out (`resetUserStores`). Null until loaded.
 */
export interface OrganizationState {
  memberships: OrganizationMembership[] | null
  canCreate: boolean | null
  error: string | null
  /** Loads memberships and the create permission together */
  fetch: () => Promise<void>
  /** Creates a gym with the user as owner, then reloads; throws so the form can show the error */
  create: (name: string) => Promise<void>
  reset: () => void
}

export interface OrganizationUseCases {
  getMyOrganizations: GetMyOrganizations
  canCreateOrganization: CanCreateOrganization
  createOrganization: CreateOrganization
}

const initialState = { memberships: null, canCreate: null, error: null }

export const createOrganizationStore = (usecases: OrganizationUseCases) => {
  let generation = 0
  return create<OrganizationState>()((set, get) => ({
    ...initialState,

    fetch: async () => {
      const mine = ++generation
      set({ error: null })
      try {
        const [memberships, canCreate] = await Promise.all([
          usecases.getMyOrganizations.execute(),
          usecases.canCreateOrganization.execute(),
        ])
        if (mine === generation) set({ memberships, canCreate })
      } catch (err) {
        if (mine === generation) set({ error: err instanceof Error ? err.message : 'Failed to load your gyms' })
      }
    },

    create: async (name) => {
      await usecases.createOrganization.execute(name)
      await get().fetch()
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
  canCreateOrganization: new CanCreateOrganization(repo),
  createOrganization: new CreateOrganization(repo),
})
