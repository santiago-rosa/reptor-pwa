import { create } from 'zustand'
import type { TrainerClient } from '@/domain/entities/TrainerClient'
import type { ClientActivityStats } from '@/domain/entities/ClientActivityStats'
import { GetMyClients } from '@/domain/usecases/GetMyClients'
import { GetClientStats } from '@/domain/usecases/GetClientStats'
import { InviteClient } from '@/domain/usecases/InviteClient'
import { ArchiveTrainerLink } from '@/domain/usecases/ArchiveTrainerLink'
import { GetPendingReviews } from '@/domain/usecases/GetPendingReviews'
import { PENDING_REVIEW_DAYS, type PendingReview } from '@/domain/entities/PendingReview'
import { SupabaseTrainerClientRepository } from '@/infrastructure/supabase/repositories/SupabaseTrainerClientRepository'
import { SupabaseWorkoutSessionRepository } from '@/infrastructure/supabase/repositories/SupabaseWorkoutSessionRepository'
import { supabase } from '@/infrastructure/supabase/client'

/** Trainer side: my client roster and invites (all statuses). Online-only. */
export interface TrainerClientsState {
  clients: TrainerClient[]
  /** Activity stats keyed by client id (active clients only) */
  stats: Record<string, ClientActivityStats>
  /** Active clients' recent finished workouts no coach has marked reviewed, newest first (P30.2) */
  pendingReviews: PendingReview[]
  loading: boolean
  error: string | null
  hasFetched: boolean
  fetchClients: (force?: boolean) => Promise<void>
  inviteClient: (email?: string | null) => Promise<TrainerClient>
  /** Cancel a pending invite (or unlink a client) */
  archiveLink: (linkId: string) => Promise<void>
  /** After a review on the session page: drop the workout from the list, or put it back when unmarked */
  syncPendingReview: (item: PendingReview, reviewed: boolean, now?: Date) => void
  reset: () => void
}

export interface TrainerClientsUseCases {
  getMyClients: GetMyClients
  getClientStats: GetClientStats
  inviteClient: InviteClient
  archiveLink: ArchiveTrainerLink
  getPendingReviews: GetPendingReviews
}

const initialState = { clients: [], stats: {}, pendingReviews: [] as PendingReview[], loading: false, error: null, hasFetched: false }

const newestFirst = (a: PendingReview, b: PendingReview) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()

export const createTrainerClientsStore = (usecases: TrainerClientsUseCases) =>
  create<TrainerClientsState>()((set, get) => ({
    ...initialState,

    fetchClients: async (force = false) => {
      if (!force && get().hasFetched) return
      set({ loading: true, error: null })
      try {
        const [clients, statsList] = await Promise.all([
          usecases.getMyClients.execute(),
          // Stats are a nice-to-have: never let them break the roster
          usecases.getClientStats.execute().catch(() => [] as ClientActivityStats[]),
        ])
        const stats = Object.fromEntries(statsList.map((s) => [s.clientId, s]))
        // Needs the roster's active clients. Like stats, a failure leaves the list empty, never the roster.
        const pendingReviews = await usecases.getPendingReviews.execute(clients).catch(() => [] as PendingReview[])
        set({ clients, stats, pendingReviews, loading: false, hasFetched: true })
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

    archiveLink: async (linkId) => {
      const archived = await usecases.archiveLink.execute(linkId)
      set({ clients: get().clients.map((c) => (c.id === linkId ? { ...c, status: archived.status, endedAt: archived.endedAt ?? null } : c)) })
    },

    syncPendingReview: (item, reviewed, now = new Date()) => {
      const rest = get().pendingReviews.filter((p) => p.sessionId !== item.sessionId)
      const recent = now.getTime() - new Date(item.startedAt).getTime() <= PENDING_REVIEW_DAYS * 86_400_000
      set({ pendingReviews: reviewed || !recent ? rest : [...rest, item].sort(newestFirst) })
    },

    reset: () => set({ ...initialState }),
  }))

const repo = new SupabaseTrainerClientRepository(supabase)
export const useTrainerClientsStore = createTrainerClientsStore({
  getMyClients: new GetMyClients(repo),
  getClientStats: new GetClientStats(repo),
  inviteClient: new InviteClient(repo),
  archiveLink: new ArchiveTrainerLink(repo),
  getPendingReviews: new GetPendingReviews(new SupabaseWorkoutSessionRepository(supabase)),
})
