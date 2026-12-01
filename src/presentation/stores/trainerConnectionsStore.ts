import { create } from 'zustand'
import type { TrainerClient } from '@/domain/entities/TrainerClient'
import type { TrainerInvite, TrainerInviteLookup } from '@/domain/entities/TrainerInvite'
import { GetMyTrainers } from '@/domain/usecases/GetMyTrainers'
import { GetPendingTrainerInvites } from '@/domain/usecases/GetPendingTrainerInvites'
import { GetTrainerInviteByCode } from '@/domain/usecases/GetTrainerInviteByCode'
import { AcceptTrainerInvite } from '@/domain/usecases/AcceptTrainerInvite'
import { DeclineTrainerInvite } from '@/domain/usecases/DeclineTrainerInvite'
import { ArchiveTrainerLink } from '@/domain/usecases/ArchiveTrainerLink'
import { SupabaseTrainerClientRepository } from '@/infrastructure/supabase/repositories/SupabaseTrainerClientRepository'
import { supabase } from '@/infrastructure/supabase/client'

/** Athlete side: my trainers and the invites I've received. Online-only, not persisted. */
export interface TrainerConnectionsState {
  pendingInvites: TrainerInvite[]
  /** Active trainer links where I'm the client */
  trainers: TrainerClient[]
  loading: boolean
  error: string | null
  fetchConnections: () => Promise<void>
  acceptInvite: (inviteId: string) => Promise<TrainerClient>
  declineInvite: (inviteId: string) => Promise<void>
  disconnectTrainer: (linkId: string) => Promise<void>
  lookupInvite: (code: string) => Promise<TrainerInviteLookup | null>
  acceptInviteCode: (code: string) => Promise<TrainerClient>
  reset: () => void
}

export interface TrainerConnectionsUseCases {
  getMyTrainers: GetMyTrainers
  getPendingInvites: GetPendingTrainerInvites
  getInviteByCode: GetTrainerInviteByCode
  acceptInvite: AcceptTrainerInvite
  declineInvite: DeclineTrainerInvite
  archiveLink: ArchiveTrainerLink
}

const initialState = { pendingInvites: [], trainers: [], loading: false, error: null }

const message = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback)

export const createTrainerConnectionsStore = (usecases: TrainerConnectionsUseCases) =>
  create<TrainerConnectionsState>()((set, get) => {
    const refreshTrainers = async () => {
      const links = await usecases.getMyTrainers.execute()
      set({ trainers: links.filter((l) => l.status === 'active') })
    }

    return {
      ...initialState,

      fetchConnections: async () => {
        set({ loading: true, error: null })
        try {
          const [pendingInvites, links] = await Promise.all([
            usecases.getPendingInvites.execute(),
            usecases.getMyTrainers.execute(),
          ])
          set({
            pendingInvites,
            trainers: links.filter((l) => l.status === 'active'),
            loading: false,
          })
        } catch (err) {
          set({ loading: false, error: message(err, 'Failed to load trainers') })
        }
      },

      acceptInvite: async (inviteId) => {
        const link = await usecases.acceptInvite.execute({ inviteId })
        set({ pendingInvites: get().pendingInvites.filter((i) => i.id !== inviteId) })
        await refreshTrainers().catch(() => undefined)
        return link
      },

      declineInvite: async (inviteId) => {
        await usecases.declineInvite.execute(inviteId)
        set({ pendingInvites: get().pendingInvites.filter((i) => i.id !== inviteId) })
      },

      disconnectTrainer: async (linkId) => {
        await usecases.archiveLink.execute(linkId)
        set({ trainers: get().trainers.filter((t) => t.id !== linkId) })
      },

      lookupInvite: (code) => usecases.getInviteByCode.execute(code),

      acceptInviteCode: async (code) => {
        const link = await usecases.acceptInvite.execute({ code })
        await refreshTrainers().catch(() => undefined)
        return link
      },

      reset: () => set({ ...initialState }),
    }
  })

const repo = new SupabaseTrainerClientRepository(supabase)
export const useTrainerConnectionsStore = createTrainerConnectionsStore({
  getMyTrainers: new GetMyTrainers(repo),
  getPendingInvites: new GetPendingTrainerInvites(repo),
  getInviteByCode: new GetTrainerInviteByCode(repo),
  acceptInvite: new AcceptTrainerInvite(repo),
  declineInvite: new DeclineTrainerInvite(repo),
  archiveLink: new ArchiveTrainerLink(repo),
})
