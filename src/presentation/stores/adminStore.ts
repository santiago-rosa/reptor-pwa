import { create } from 'zustand'
import type { AdminCoach } from '@/domain/entities/AdminCoach'
import type { AdminCoachDetail } from '@/domain/entities/AdminCoachDetail'
import type { CoachSubscription, SetCoachSubscriptionInput } from '@/domain/entities/CoachSubscription'
import type { AdminOverview } from '@/domain/entities/AdminOverview'
import type { CoachAccessRequest } from '@/domain/entities/CoachAccess'
import type { AdminOrganization, CreateOrganizationInput } from '@/domain/entities/Organization'
import { CheckAdminAccess } from '@/domain/usecases/CheckAdminAccess'
import { GetAdminOverview } from '@/domain/usecases/GetAdminOverview'
import { ListAdminCoaches } from '@/domain/usecases/ListAdminCoaches'
import { GetAdminCoachDetail } from '@/domain/usecases/GetAdminCoachDetail'
import { ListCoachSubscriptions } from '@/domain/usecases/ListCoachSubscriptions'
import { SetCoachSubscription } from '@/domain/usecases/SetCoachSubscription'
import { ListCoachRequests } from '@/domain/usecases/ListCoachRequests'
import { ListLinkTree } from '@/domain/usecases/ListLinkTree'
import { UnlinkFromOrgChart } from '@/domain/usecases/UnlinkFromOrgChart'
import type { LinkTreeRow, UnlinkTarget } from '@/domain/entities/LinkTree'
import { CreateCoachInvite } from '@/domain/usecases/CreateCoachInvite'
import { ListCoachInvites } from '@/domain/usecases/ListCoachInvites'
import { RevokeCoachInvite } from '@/domain/usecases/RevokeCoachInvite'
import type { CoachInvite } from '@/domain/entities/CoachInvite'
import { DecideCoachRequest } from '@/domain/usecases/DecideCoachRequest'
import { SetTrainerMode } from '@/domain/usecases/SetTrainerMode'
import { SetAccountBlocked } from '@/domain/usecases/SetAccountBlocked'
import { ListAdminOrganizations } from '@/domain/usecases/ListAdminOrganizations'
import { CreateAdminOrganization } from '@/domain/usecases/CreateAdminOrganization'
import { SetOrganizationOwner } from '@/domain/usecases/SetOrganizationOwner'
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
  /** Payment records by coach id (P33.4); null until loaded. A coach with no entry has no record. */
  subscriptions: Record<string, CoachSubscription> | null
  subscriptionsError: string | null
  /** Pending coach access requests (P35.1); null until loaded */
  coachRequests: CoachAccessRequest[] | null
  coachRequestsError: string | null
  /** Coach invite links (P35.2): open ones, then recently closed; null until loaded */
  coachInvites: CoachInvite[] | null
  coachInvitesError: string | null
  /** The org chart's rows (P39.2); null until loaded */
  linkTree: LinkTreeRow[] | null
  linkTreeLoading: boolean
  linkTreeError: string | null
  /** Every gym (P36.1); null until loaded */
  organizations: AdminOrganization[] | null
  organizationsError: string | null
  /** Asks the database once per session (or again with `force`). A failure counts as "not admin". */
  checkAccess: (force?: boolean) => Promise<boolean>
  fetchOverview: () => Promise<void>
  fetchCoaches: () => Promise<void>
  fetchCoachDetail: (coachId: string) => Promise<void>
  fetchSubscriptions: () => Promise<void>
  /** Saves a coach's payment record; throws so the form can show the error */
  saveSubscription: (input: SetCoachSubscriptionInput) => Promise<void>
  fetchCoachRequests: () => Promise<void>
  /** Approves or declines a request; throws so the row can show the error */
  decideCoachRequest: (userId: string, approve: boolean) => Promise<void>
  /** Revokes or restores Trainer Mode (P33.5); throws so the panel can show the error */
  setTrainerMode: (userId: string, on: boolean) => Promise<void>
  /** Blocks or unblocks an account (P33.5); throws so the panel can show the error */
  setAccountBlocked: (userId: string, blocked: boolean) => Promise<void>
  fetchLinkTree: () => Promise<void>
  /** Cuts a link (P39.3); the row leaves the chart at once, then the chart reloads. Throws for the dialog. */
  unlink: (target: UnlinkTarget) => Promise<void>
  /** Revoke/restore Trainer Mode or block/unblock from the chart (P39.4), then reload it. Throws for the caller. */
  setAccessFromChart: (userId: string, change: { trainer: boolean } | { blocked: boolean }) => Promise<void>
  fetchCoachInvites: () => Promise<void>
  /** Creates a link and puts it first in the list; throws so the form can show the error */
  createCoachInvite: (label: string) => Promise<CoachInvite>
  /** Turns a link off, then reloads the list; throws so the row can show the error */
  revokeCoachInvite: (inviteId: string) => Promise<void>
  fetchOrganizations: () => Promise<void>
  /** Creates a gym (and links its owner), then reloads the list; throws so the form can show it */
  createOrganization: (input: CreateOrganizationInput) => Promise<void>
  /** Links or changes a gym's owner, then reloads the list; throws so the row can show it */
  setOrganizationOwner: (orgId: string, ownerEmail: string) => Promise<void>
  reset: () => void
}

export interface AdminUseCases {
  checkAdminAccess: CheckAdminAccess
  getAdminOverview: GetAdminOverview
  listAdminCoaches: ListAdminCoaches
  getAdminCoachDetail: GetAdminCoachDetail
  listCoachSubscriptions: ListCoachSubscriptions
  setCoachSubscription: SetCoachSubscription
  listCoachRequests: ListCoachRequests
  decideCoachRequest: DecideCoachRequest
  createCoachInvite: CreateCoachInvite
  listLinkTree: ListLinkTree
  unlinkFromOrgChart: UnlinkFromOrgChart
  listCoachInvites: ListCoachInvites
  revokeCoachInvite: RevokeCoachInvite
  setTrainerMode: SetTrainerMode
  setAccountBlocked: SetAccountBlocked
  listOrganizations: ListAdminOrganizations
  createOrganization: CreateAdminOrganization
  setOrganizationOwner: SetOrganizationOwner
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
  subscriptions: null,
  subscriptionsError: null,
  coachRequests: null,
  coachRequestsError: null,
  coachInvites: null,
  coachInvitesError: null,
  linkTree: null,
  linkTreeLoading: false,
  linkTreeError: null,
  organizations: null,
  organizationsError: null,
}

export const createAdminStore = (usecases: AdminUseCases) => {
  let inFlight: Promise<boolean> | null = null
  let latestCoachId: string | null = null
  return create<AdminState>()((set, get) => {
    /** Applies an account change to the open coach detail and the coaches list, without a refetch */
    const patchAccount = (userId: string, change: { isTrainer?: boolean; blocked?: boolean }) =>
      set((s) => ({
        coachDetail:
          s.coachDetail?.coachId === userId && s.coachDetail.detail
            ? { ...s.coachDetail, detail: { ...s.coachDetail.detail, coach: { ...s.coachDetail.detail.coach, ...change } } }
            : s.coachDetail,
        coaches: s.coaches?.map((c) => (c.id === userId ? { ...c, ...change } : c)) ?? null,
      }))

    return {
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

      fetchSubscriptions: async () => {
        set({ subscriptionsError: null })
        try {
          const list = await usecases.listCoachSubscriptions.execute()
          set({ subscriptions: Object.fromEntries(list.map((s) => [s.coachId, s])) })
        } catch (err) {
          set({ subscriptionsError: err instanceof Error ? err.message : 'Failed to load payment status' })
        }
      },

      saveSubscription: async (input) => {
        const saved = await usecases.setCoachSubscription.execute(input)
        set((s) => ({ subscriptions: { ...(s.subscriptions ?? {}), [saved.coachId]: saved } }))
      },

      fetchCoachRequests: async () => {
        set({ coachRequestsError: null })
        try {
          set({ coachRequests: await usecases.listCoachRequests.execute() })
        } catch (err) {
          set({ coachRequestsError: err instanceof Error ? err.message : 'Failed to load coach requests' })
        }
      },

      decideCoachRequest: async (userId, approve) => {
        await usecases.decideCoachRequest.execute(userId, approve)
        set((s) => ({ coachRequests: (s.coachRequests ?? []).filter((r) => r.userId !== userId) }))
        // A new coach shows up in the numbers and the coaches table
        if (approve) {
          void get().fetchOverview()
          void get().fetchCoaches()
        }
      },

      setTrainerMode: async (userId, on) => {
        const isTrainer = await usecases.setTrainerMode.execute(userId, on)
        patchAccount(userId, { isTrainer })
        void get().fetchOverview()
      },

      setAccountBlocked: async (userId, blocked) => {
        const now = await usecases.setAccountBlocked.execute(userId, blocked)
        patchAccount(userId, { blocked: now })
      },

      fetchLinkTree: async () => {
        set({ linkTreeLoading: true, linkTreeError: null })
        try {
          set({ linkTree: await usecases.listLinkTree.execute(), linkTreeLoading: false })
        } catch (err) {
          set({ linkTreeLoading: false, linkTreeError: err instanceof Error ? err.message : 'Failed to load the org chart' })
        }
      },

      unlink: async (target) => {
        await usecases.unlinkFromOrgChart.execute(target)
        const gone = (r: LinkTreeRow) =>
          target.kind === 'gym'
            ? r.org?.id === target.orgId && r.person?.id === target.userId && r.kind !== 'gym'
            : r.linkId === target.linkId
        set((s) => ({ linkTree: s.linkTree ? s.linkTree.filter((r) => !gone(r)) : s.linkTree }))
        // Someone may now have no coach: the server knows where they belong
        void get().fetchLinkTree()
      },

      setAccessFromChart: async (userId, change) => {
        if ('trainer' in change) await get().setTrainerMode(userId, change.trainer)
        else await get().setAccountBlocked(userId, change.blocked)
        // The person may appear in several places: the server's view updates them all
        await get().fetchLinkTree()
      },

      fetchCoachInvites: async () => {
        set({ coachInvitesError: null })
        try {
          set({ coachInvites: await usecases.listCoachInvites.execute() })
        } catch (err) {
          set({ coachInvitesError: err instanceof Error ? err.message : 'Failed to load coach invites' })
        }
      },

      createCoachInvite: async (label) => {
        const invite = await usecases.createCoachInvite.execute(label)
        set((s) => ({ coachInvites: [invite, ...(s.coachInvites ?? []).filter((i) => i.id !== invite.id)] }))
        return invite
      },

      revokeCoachInvite: async (inviteId) => {
        await usecases.revokeCoachInvite.execute(inviteId)
        await get().fetchCoachInvites()
      },

      fetchOrganizations: async () => {
        set({ organizationsError: null })
        try {
          set({ organizations: await usecases.listOrganizations.execute() })
        } catch (err) {
          set({ organizationsError: err instanceof Error ? err.message : 'Failed to load the gyms' })
        }
      },

      createOrganization: async (input) => {
        await usecases.createOrganization.execute(input)
        await get().fetchOrganizations()
      },

      setOrganizationOwner: async (orgId, ownerEmail) => {
        await usecases.setOrganizationOwner.execute(orgId, ownerEmail)
        await get().fetchOrganizations()
      },

      reset: () => {
        inFlight = null
        latestCoachId = null
        set({ ...initialState })
      },
    }
  })
}

const repo = new SupabaseAdminRepository(supabase)
export const useAdminStore = createAdminStore({
  checkAdminAccess: new CheckAdminAccess(repo),
  getAdminOverview: new GetAdminOverview(repo),
  listAdminCoaches: new ListAdminCoaches(repo),
  getAdminCoachDetail: new GetAdminCoachDetail(repo),
  listCoachSubscriptions: new ListCoachSubscriptions(repo),
  setCoachSubscription: new SetCoachSubscription(repo),
  listCoachRequests: new ListCoachRequests(repo),
  decideCoachRequest: new DecideCoachRequest(repo),
  createCoachInvite: new CreateCoachInvite(repo),
  listLinkTree: new ListLinkTree(repo),
  unlinkFromOrgChart: new UnlinkFromOrgChart(repo),
  listCoachInvites: new ListCoachInvites(repo),
  revokeCoachInvite: new RevokeCoachInvite(repo),
  setTrainerMode: new SetTrainerMode(repo),
  setAccountBlocked: new SetAccountBlocked(repo),
  listOrganizations: new ListAdminOrganizations(repo),
  createOrganization: new CreateAdminOrganization(repo),
  setOrganizationOwner: new SetOrganizationOwner(repo),
})
