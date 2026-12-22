import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { StateStorage } from 'zustand/middleware'
import type { UserProfile } from '@/domain/entities/UserProfile'
import { GetCurrentProfile } from '@/domain/usecases/GetCurrentProfile'
import type { CoachAccessStatus } from '@/domain/entities/CoachAccess'
import { GetCoachAccess } from '@/domain/usecases/GetCoachAccess'
import { RequestCoachAccess } from '@/domain/usecases/RequestCoachAccess'
import { LookupCoachInvite } from '@/domain/usecases/LookupCoachInvite'
import { AcceptCoachInvite } from '@/domain/usecases/AcceptCoachInvite'
import type { CoachInviteLookup } from '@/domain/entities/CoachInvite'
import { UpdateProfile } from '@/domain/usecases/UpdateProfile'
import { SupabaseProfileRepository } from '@/infrastructure/supabase/repositories/SupabaseProfileRepository'
import { supabase } from '@/infrastructure/supabase/client'
import { idbStorage } from './idbStorage'

export interface ProfileState {
  profile: UserProfile | null
  loading: boolean
  error: string | null
  /** True once the profile has been fetched from the server in this app session */
  hasFetched: boolean
  /** Loads the profile for `userId`. Skips the network if already fetched for that user, unless `force`. */
  fetchProfile: (userId: string, force?: boolean) => Promise<void>
  /** Coach access (P35.1); null until asked, or when it couldn't be read (offline) */
  coachAccess: CoachAccessStatus | null
  /** Reads coach access; once approved, reloads the profile so Trainer Mode shows up */
  fetchCoachAccess: () => Promise<void>
  /** Asks for Trainer Mode; throws so the page can show the error */
  requestCoachAccess: () => Promise<CoachAccessStatus>
  /** What a coach invite link means for the signed-in person (P35.2); null for an unknown code */
  lookupCoachInvite: (code: string) => Promise<CoachInviteLookup | null>
  /** Uses a coach invite link, then reloads the profile so Trainer Mode shows up now; throws on refusal */
  acceptCoachInvite: (code: string) => Promise<void>
  updateFullName: (fullName: string) => Promise<UserProfile>
  /** @internal approved by the admin but the cached profile predates it: reload it */
  syncApproval: () => Promise<void>
  reset: () => void
}

export interface ProfileStoreUseCases {
  getCurrentProfile: GetCurrentProfile
  getCoachAccess: GetCoachAccess
  requestCoachAccess: RequestCoachAccess
  lookupCoachInvite: LookupCoachInvite
  acceptCoachInvite: AcceptCoachInvite
  updateProfile: UpdateProfile
}

const initialState = {
  profile: null,
  loading: false,
  error: null,
  hasFetched: false,
  coachAccess: null,
}

export const createProfileStore = (
  usecases: ProfileStoreUseCases,
  customStorage: StateStorage = idbStorage
) =>
  create<ProfileState>()(
    persist(
      (set, get) => ({
        ...initialState,

        fetchProfile: async (userId: string, force = false) => {
          const cached = get().profile
          if (!force && get().hasFetched && cached?.id === userId) return

          // Never expose a cached profile that belongs to another account
          if (cached && cached.id !== userId) {
            set({ profile: null, hasFetched: false })
          }

          set({ loading: true, error: null })
          try {
            const profile = await usecases.getCurrentProfile.execute()
            if (profile && profile.id !== userId) {
              // Auth changed while the request was in flight; ignore the stale result
              set({ loading: false })
              return
            }
            set({ profile, loading: false, error: null, hasFetched: true })
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Failed to fetch profile'
            // Offline-safe: keep the cached profile for this user and stay quiet
            set((state) => ({
              loading: false,
              error: state.profile?.id === userId ? null : message,
            }))
          }
        },

        fetchCoachAccess: async () => {
          const owner = get().profile?.id
          let coachAccess: CoachAccessStatus
          try {
            coachAccess = await usecases.getCoachAccess.execute()
          } catch {
            return // offline: keep what we knew
          }
          if (get().profile?.id !== owner) return // signed out or switched account meanwhile
          set({ coachAccess })
          await get().syncApproval()
        },

        requestCoachAccess: async () => {
          const coachAccess = await usecases.requestCoachAccess.execute()
          set({ coachAccess })
          await get().syncApproval()
          return coachAccess
        },

        lookupCoachInvite: (code: string) => usecases.lookupCoachInvite.execute(code),

        acceptCoachInvite: async (code: string) => {
          const coachAccess = await usecases.acceptCoachInvite.execute(code)
          set({ coachAccess })
          await get().syncApproval()
        },

        syncApproval: async () => {
          const { profile, coachAccess } = get()
          if (coachAccess === 'approved' && profile && !profile.isTrainer) await get().fetchProfile(profile.id, true)
        },

        updateFullName: async (fullName: string) => {
          set({ loading: true, error: null })
          try {
            const profile = await usecases.updateProfile.execute({ fullName })
            set({ profile, loading: false, error: null, hasFetched: true })
            return profile
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Failed to update profile'
            set({ error: message, loading: false })
            throw err
          }
        },

        reset: () => set({ ...initialState }),
      }),
      {
        name: 'profile-cache',
        storage: createJSONStorage(() => customStorage),
        partialize: (state) => ({ profile: state.profile } as ProfileState),
      }
    )
  )

const repo = new SupabaseProfileRepository(supabase)
export const useProfileStore = createProfileStore({
  getCurrentProfile: new GetCurrentProfile(repo),
  getCoachAccess: new GetCoachAccess(repo),
  requestCoachAccess: new RequestCoachAccess(repo),
  lookupCoachInvite: new LookupCoachInvite(repo),
  acceptCoachInvite: new AcceptCoachInvite(repo),
  updateProfile: new UpdateProfile(repo),
})
