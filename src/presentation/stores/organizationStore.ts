import { create } from 'zustand'
import type {
  InviteRole,
  OrganizationInvite,
  OrganizationInviteLookup,
  OrganizationMembership,
  OrganizationPerson,
  OrgRole,
} from '@/domain/entities/Organization'
import { GetMyOrganizations } from '@/domain/usecases/GetMyOrganizations'
import { GetGymInvites } from '@/domain/usecases/GetGymInvites'
import { CreateGymInvite } from '@/domain/usecases/CreateGymInvite'
import { RevokeGymInvite } from '@/domain/usecases/RevokeGymInvite'
import { LookupGymInvite } from '@/domain/usecases/LookupGymInvite'
import { JoinGym } from '@/domain/usecases/JoinGym'
import { LeaveGym } from '@/domain/usecases/LeaveGym'
import { GetGymPeople } from '@/domain/usecases/GetGymPeople'
import { RemoveGymPerson } from '@/domain/usecases/RemoveGymPerson'
import { RenameGym } from '@/domain/usecases/RenameGym'
import { SupabaseOrganizationRepository } from '@/infrastructure/supabase/repositories/SupabaseOrganizationRepository'
import { supabase } from '@/infrastructure/supabase/client'

/** The gym an owner is managing (P36.2): its live links and its people */
export interface GymManagement {
  orgId: string
  invites: OrganizationInvite[]
  people: OrganizationPerson[]
}

/**
 * The signed-in user's gyms (Epic 36). Online-only and never persisted for now; cleared on
 * sign-out (`resetUserStores`). Null until loaded. Only the app admin creates gyms (adminStore).
 */
export interface OrganizationState {
  memberships: OrganizationMembership[] | null
  error: string | null
  /** The gym open in the owner's management page (P36.2); null until loaded */
  management: GymManagement | null
  managementError: string | null
  fetch: () => Promise<void>
  fetchManagement: (orgId: string) => Promise<void>
  /** Creates or replaces the coach or member link; throws so the page can show it */
  createInvite: (orgId: string, role: InviteRole) => Promise<void>
  revokeInvite: (orgId: string, inviteId: string) => Promise<void>
  removePerson: (orgId: string, userId: string) => Promise<void>
  lookupInvite: (code: string) => Promise<OrganizationInviteLookup | null>
  /** Joins with a link and reloads the user's gyms; returns the role joined as */
  join: (code: string) => Promise<OrgRole>
  /** Leaves a gym and reloads the user's gyms */
  leave: (orgId: string) => Promise<void>
  /** The owner renames the gym (P36.7a); throws so the page can show it */
  rename: (orgId: string, name: string) => Promise<void>
  reset: () => void
}

export interface OrganizationUseCases {
  getMyOrganizations: GetMyOrganizations
  getGymInvites: GetGymInvites
  createGymInvite: CreateGymInvite
  revokeGymInvite: RevokeGymInvite
  lookupGymInvite: LookupGymInvite
  joinGym: JoinGym
  leaveGym: LeaveGym
  getGymPeople: GetGymPeople
  removeGymPerson: RemoveGymPerson
  renameGym: RenameGym
}

const initialState = { memberships: null, error: null, management: null, managementError: null }

export const createOrganizationStore = (usecases: OrganizationUseCases) => {
  // Answers that arrive after a sign-out or for a gym the owner already left are dropped
  let generation = 0
  let latestOrg: string | null = null
  return create<OrganizationState>()((set, get) => ({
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

    fetchManagement: async (orgId) => {
      const mine = generation
      latestOrg = orgId
      if (get().management?.orgId !== orgId) set({ management: null })
      set({ managementError: null })
      try {
        const [invites, people] = await Promise.all([usecases.getGymInvites.execute(orgId), usecases.getGymPeople.execute(orgId)])
        if (mine === generation && latestOrg === orgId) set({ management: { orgId, invites, people } })
      } catch (err) {
        if (mine === generation && latestOrg === orgId) {
          set({ managementError: err instanceof Error ? err.message : 'Failed to load the gym' })
        }
      }
    },

    createInvite: async (orgId, role) => {
      await usecases.createGymInvite.execute(orgId, role)
      await get().fetchManagement(orgId)
    },

    revokeInvite: async (orgId, inviteId) => {
      await usecases.revokeGymInvite.execute(inviteId)
      await get().fetchManagement(orgId)
    },

    removePerson: async (orgId, userId) => {
      await usecases.removeGymPerson.execute(orgId, userId)
      await get().fetchManagement(orgId)
    },

    lookupInvite: (code) => usecases.lookupGymInvite.execute(code),

    join: async (code) => {
      const role = await usecases.joinGym.execute(code)
      await get().fetch()
      return role
    },

    leave: async (orgId) => {
      await usecases.leaveGym.execute(orgId)
      await get().fetch()
    },

    rename: async (orgId, name) => {
      const mine = generation
      const renamed = await usecases.renameGym.execute(orgId, name)
      if (mine !== generation) return
      set((s) => ({
        memberships:
          s.memberships?.map((m) => (m.organization.id === orgId ? { ...m, organization: { ...m.organization, name: renamed.name } } : m)) ??
          null,
      }))
    },

    reset: () => {
      generation++
      latestOrg = null
      set({ ...initialState })
    },
  }))
}

const repo = new SupabaseOrganizationRepository(supabase)
export const useOrganizationStore = createOrganizationStore({
  getMyOrganizations: new GetMyOrganizations(repo),
  getGymInvites: new GetGymInvites(repo),
  createGymInvite: new CreateGymInvite(repo),
  revokeGymInvite: new RevokeGymInvite(repo),
  lookupGymInvite: new LookupGymInvite(repo),
  joinGym: new JoinGym(repo),
  leaveGym: new LeaveGym(repo),
  getGymPeople: new GetGymPeople(repo),
  removeGymPerson: new RemoveGymPerson(repo),
  renameGym: new RenameGym(repo),
})
