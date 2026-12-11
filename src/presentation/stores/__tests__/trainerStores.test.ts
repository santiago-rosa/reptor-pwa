import { describe, it, expect, vi } from 'vitest'
import { createTrainerConnectionsStore } from '../trainerConnectionsStore'
import { createTrainerClientsStore } from '../trainerClientsStore'
import { GetMyTrainers } from '@/domain/usecases/GetMyTrainers'
import { GetMyClients } from '@/domain/usecases/GetMyClients'
import { GetPendingTrainerInvites } from '@/domain/usecases/GetPendingTrainerInvites'
import { GetTrainerInviteByCode } from '@/domain/usecases/GetTrainerInviteByCode'
import { AcceptTrainerInvite } from '@/domain/usecases/AcceptTrainerInvite'
import { DeclineTrainerInvite } from '@/domain/usecases/DeclineTrainerInvite'
import { ArchiveTrainerLink } from '@/domain/usecases/ArchiveTrainerLink'
import { InviteClient } from '@/domain/usecases/InviteClient'
import { GetClientStats } from '@/domain/usecases/GetClientStats'
import { GetPendingReviews } from '@/domain/usecases/GetPendingReviews'
import type { IWorkoutSessionRepository } from '@/domain/repositories/IWorkoutSessionRepository'
import type { PendingReview } from '@/domain/entities/PendingReview'
import type { ITrainerClientRepository } from '@/domain/repositories/ITrainerClientRepository'
import type { TrainerClient } from '@/domain/entities/TrainerClient'

const link = (overrides: Partial<TrainerClient> = {}): TrainerClient => ({
  id: 'tc-1',
  trainerId: 't-1',
  trainerName: 'Coach',
  trainerEmail: 'coach@x.co',
  clientId: 'me',
  clientName: null,
  clientEmail: 'me@x.co',
  inviteEmail: null,
  inviteCode: 'ABC123DEF456',
  status: 'active',
  ...overrides,
})

const mockRepo = (overrides: Partial<ITrainerClientRepository> = {}) =>
  ({
    getClientsForTrainer: vi.fn().mockResolvedValue([]),
    getTrainersForClient: vi.fn().mockResolvedValue([link(), link({ id: 'tc-old', status: 'archived' })]),
    getClientStats: vi.fn().mockResolvedValue([]),
    inviteClient: vi.fn(),
    getPendingInvitesForClient: vi.fn().mockResolvedValue([{ id: 'inv-1', trainerId: 't-2', trainerName: 'B', trainerEmail: null }]),
    getInviteByCode: vi.fn().mockResolvedValue(null),
    acceptInvite: vi.fn().mockResolvedValue(link({ id: 'inv-1', trainerId: 't-2' })),
    declineInvite: vi.fn().mockResolvedValue(undefined),
    archiveLink: vi.fn().mockResolvedValue(link({ status: 'archived' })),
    ...overrides,
  }) as ITrainerClientRepository

const connections = (repo: ITrainerClientRepository) =>
  createTrainerConnectionsStore({
    getMyTrainers: new GetMyTrainers(repo),
    getPendingInvites: new GetPendingTrainerInvites(repo),
    getInviteByCode: new GetTrainerInviteByCode(repo),
    acceptInvite: new AcceptTrainerInvite(repo),
    declineInvite: new DeclineTrainerInvite(repo),
    archiveLink: new ArchiveTrainerLink(repo),
  })

describe('trainerConnectionsStore', () => {
  it('loads pending invites and only active trainers', async () => {
    const store = connections(mockRepo())
    await store.getState().fetchConnections()
    expect(store.getState().pendingInvites).toHaveLength(1)
    expect(store.getState().trainers.map((t) => t.id)).toEqual(['tc-1'])
  })

  it('records an error when loading fails', async () => {
    const store = connections(mockRepo({ getPendingInvitesForClient: vi.fn().mockRejectedValue(new Error('offline')) }))
    await store.getState().fetchConnections()
    expect(store.getState().error).toBe('offline')
    expect(store.getState().loading).toBe(false)
  })

  it('accepting removes the invite and refreshes trainers', async () => {
    const repo = mockRepo()
    const store = connections(repo)
    await store.getState().fetchConnections()
    await store.getState().acceptInvite('inv-1')
    expect(repo.acceptInvite).toHaveBeenCalledWith({ inviteId: 'inv-1' })
    expect(store.getState().pendingInvites).toEqual([])
    expect(repo.getTrainersForClient).toHaveBeenCalledTimes(2)
  })

  it('declining removes the invite; errors propagate and keep it', async () => {
    const failing = connections(mockRepo({ declineInvite: vi.fn().mockRejectedValue(new Error('nope')) }))
    await failing.getState().fetchConnections()
    await expect(failing.getState().declineInvite('inv-1')).rejects.toThrow('nope')
    expect(failing.getState().pendingInvites).toHaveLength(1)

    const ok = connections(mockRepo())
    await ok.getState().fetchConnections()
    await ok.getState().declineInvite('inv-1')
    expect(ok.getState().pendingInvites).toEqual([])
  })

  it('disconnecting removes the trainer', async () => {
    const repo = mockRepo()
    const store = connections(repo)
    await store.getState().fetchConnections()
    await store.getState().disconnectTrainer('tc-1')
    expect(repo.archiveLink).toHaveBeenCalledWith('tc-1')
    expect(store.getState().trainers).toEqual([])
  })

  it('accepts by code and resets', async () => {
    const repo = mockRepo()
    const store = connections(repo)
    await store.getState().acceptInviteCode('abc123def456')
    expect(repo.acceptInvite).toHaveBeenCalledWith({ code: 'ABC123DEF456' })
    store.getState().reset()
    expect(store.getState()).toMatchObject({ trainers: [], pendingInvites: [], error: null })
  })
})

describe('trainerClientsStore', () => {
  const clientsStore = (repo: ITrainerClientRepository, findAwaitingReview = vi.fn().mockResolvedValue([])) =>
    createTrainerClientsStore({
      getMyClients: new GetMyClients(repo),
      getClientStats: new GetClientStats(repo),
      inviteClient: new InviteClient(repo),
      archiveLink: new ArchiveTrainerLink(repo),
      getPendingReviews: new GetPendingReviews({ findAwaitingReview } as unknown as IWorkoutSessionRepository),
    })

  const pending = (sessionId: string, startedAt: string): PendingReview => ({ sessionId, clientId: 'me', title: sessionId, startedAt })

  it('loads the pending reviews for active clients, and survives their failure (P30.2)', async () => {
    const items = [pending('s-1', new Date().toISOString())]
    const findAwaitingReview = vi.fn().mockResolvedValue(items)
    const repo = mockRepo({
      getClientsForTrainer: vi.fn().mockResolvedValue([link(), link({ id: 'tc-2', clientId: 'old', status: 'archived' })]),
    })
    const ok = clientsStore(repo, findAwaitingReview)
    await ok.getState().fetchClients()
    expect(findAwaitingReview).toHaveBeenCalledWith(['me'], expect.any(Date))
    expect(ok.getState().pendingReviews).toEqual(items)

    const failing = clientsStore(repo, vi.fn().mockRejectedValue(new Error('boom')))
    await failing.getState().fetchClients()
    expect(failing.getState().clients).toHaveLength(2)
    expect(failing.getState().pendingReviews).toEqual([])
    expect(failing.getState().error).toBeNull()
  })

  it('syncPendingReview drops a reviewed workout and puts back an unmarked recent one, newest first', () => {
    const now = new Date('2026-12-11T12:00:00Z')
    const store = clientsStore(mockRepo())
    store.setState({ pendingReviews: [pending('new', '2026-12-10T10:00:00Z'), pending('old', '2026-12-01T10:00:00Z')] })

    const middle = pending('mid', '2026-12-05T10:00:00Z')
    store.getState().syncPendingReview(middle, false, now)
    expect(store.getState().pendingReviews.map((p) => p.sessionId)).toEqual(['new', 'mid', 'old'])
    store.getState().syncPendingReview(middle, false, now)
    expect(store.getState().pendingReviews).toHaveLength(3)

    store.getState().syncPendingReview(pending('new', '2026-12-10T10:00:00Z'), true, now)
    expect(store.getState().pendingReviews.map((p) => p.sessionId)).toEqual(['mid', 'old'])

    // Unmarking a workout older than the window doesn't bring it back
    store.getState().syncPendingReview(pending('ancient', '2026-11-01T10:00:00Z'), false, now)
    expect(store.getState().pendingReviews.map((p) => p.sessionId)).toEqual(['mid', 'old'])
  })

  it('reset clears the pending reviews', () => {
    const store = clientsStore(mockRepo())
    store.setState({ pendingReviews: [pending('s-1', '2026-12-10T10:00:00Z')] })
    store.getState().reset()
    expect(store.getState().pendingReviews).toEqual([])
  })

  it('fetches once unless forced', async () => {
    const repo = mockRepo({ getClientsForTrainer: vi.fn().mockResolvedValue([link()]) })
    const store = clientsStore(repo)
    await store.getState().fetchClients()
    await store.getState().fetchClients()
    expect(repo.getClientsForTrainer).toHaveBeenCalledTimes(1)
    await store.getState().fetchClients(true)
    expect(repo.getClientsForTrainer).toHaveBeenCalledTimes(2)
  })

  it('loads stats keyed by client and survives a stats failure', async () => {
    const stats = { clientId: 'me', lastWorkoutAt: '2026-11-30', workoutsLast7Days: 3, volumeLast7Days: 0, plansCount: 2 }
    const ok = clientsStore(mockRepo({
      getClientsForTrainer: vi.fn().mockResolvedValue([link()]),
      getClientStats: vi.fn().mockResolvedValue([stats]),
    }))
    await ok.getState().fetchClients()
    expect(ok.getState().stats.me).toEqual(stats)

    const failing = clientsStore(mockRepo({
      getClientsForTrainer: vi.fn().mockResolvedValue([link()]),
      getClientStats: vi.fn().mockRejectedValue(new Error('boom')),
    }))
    await failing.getState().fetchClients()
    expect(failing.getState().clients).toHaveLength(1)
    expect(failing.getState().stats).toEqual({})
    expect(failing.getState().error).toBeNull()
  })

  it('archiveLink marks the entry archived', async () => {
    const pending = link({ id: 'inv-9', status: 'pending', clientId: null })
    const repo = mockRepo({
      getClientsForTrainer: vi.fn().mockResolvedValue([pending]),
      archiveLink: vi.fn().mockResolvedValue({ ...pending, status: 'archived' }),
    })
    const store = clientsStore(repo)
    await store.getState().fetchClients()
    await store.getState().archiveLink('inv-9')
    expect(repo.archiveLink).toHaveBeenCalledWith('inv-9')
    expect(store.getState().clients[0]!.status).toBe('archived')
  })

  it('adds a new invite at the top without duplicating a reused one', async () => {
    const pending = link({ id: 'inv-9', status: 'pending', clientId: null, inviteEmail: 'a@b.co' })
    const repo = mockRepo({
      getClientsForTrainer: vi.fn().mockResolvedValue([link()]),
      inviteClient: vi.fn().mockResolvedValue(pending),
    })
    const store = clientsStore(repo)
    await store.getState().fetchClients()
    await store.getState().inviteClient('a@b.co')
    await store.getState().inviteClient('a@b.co')
    expect(store.getState().clients.map((c) => c.id)).toEqual(['inv-9', 'tc-1'])
  })
})
