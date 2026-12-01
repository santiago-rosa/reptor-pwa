import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { StateStorage } from 'zustand/middleware'
import type { UserProfile } from '@/domain/entities/UserProfile'
import { GetCurrentProfile } from '@/domain/usecases/GetCurrentProfile'
import { EnableTrainerMode } from '@/domain/usecases/EnableTrainerMode'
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
  enableTrainerMode: () => Promise<UserProfile>
  updateFullName: (fullName: string) => Promise<UserProfile>
  reset: () => void
}

export interface ProfileStoreUseCases {
  getCurrentProfile: GetCurrentProfile
  enableTrainerMode: EnableTrainerMode
  updateProfile: UpdateProfile
}

const initialState = {
  profile: null,
  loading: false,
  error: null,
  hasFetched: false,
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

        enableTrainerMode: async () => {
          set({ loading: true, error: null })
          try {
            const profile = await usecases.enableTrainerMode.execute()
            set({ profile, loading: false, error: null, hasFetched: true })
            return profile
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Failed to enable trainer mode'
            set({ error: message, loading: false })
            throw err
          }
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
  enableTrainerMode: new EnableTrainerMode(repo),
  updateProfile: new UpdateProfile(repo),
})
