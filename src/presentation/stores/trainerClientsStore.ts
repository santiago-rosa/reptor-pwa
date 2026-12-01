import { create } from 'zustand'
import type { TrainerClient } from '@/domain/entities/TrainerClient'
import { GetMyClients } from '@/domain/usecases/GetMyClients'
import { InviteClient } from '@/domain/usecases/InviteClient'
import { SupabaseTrainerClientRepository } from '@/infrastructure/supabase/repositories/SupabaseTrainerClientRepository'
import { supabase } from '@/infrastructure/supabase/client'

/** Trainer side: my client roster and invites (all statuses). */
export interface TrainerClientsState {
  clients: TrainerClient[]
  loading: boolean
  error: string | null
  hasFetched: boolean
  fetchClients: (force?: boolean) => Promise<void>
  inviteClient: (email?: string | null) => Promise<TrainerClient>
  reset: () => void
}

export interface TrainerClientsUseCases {
  getMyClients: GetMyClients
  inviteClient: InviteClient
}

const initialState = { clients: [], loading: false, error: null, hasFetched: false }

export const createTrainerClientsStore = (usecases: TrainerClientsUseCases) =>
  create<TrainerClientsState>()((set, get) => ({
    ...initialState,

    fetchClients: async (force = false) => {
      if (!force && get().hasFetched) return
      set({ loading: true, error: null })
      try {
        const clients = await usecases.getMyClients.execute()
        set({ clients, loading: false, hasFetched: true })
      } catch (err) {
        set({ loading: false, error: err instanceof Error ? err.message : 'Failed to load clients' })
      }
    },

    inviteClient: async (email) => {
      const link = await usecases.inviteClient.execute(email)
      // The server may return an existing pending invite for the same email
      set({ clients: [link, ...get().clients.filter((c) => c.id !== link.id)] })
      return link
    },

    reset: () => set({ ...initialState }),
  }))

const repo = new SupabaseTrainerClientRepository(supabase)
export const useTrainerClientsStore = createTrainerClientsStore({
  getMyClients: new GetMyClients(repo),
  inviteClient: new InviteClient(repo),
})
