import { describe, it, expect, vi } from 'vitest'
import { createAdminStore } from '../adminStore'
import { CheckAdminAccess } from '@/domain/usecases/CheckAdminAccess'
import { GetAdminOverview } from '@/domain/usecases/GetAdminOverview'
import { ListAdminCoaches } from '@/domain/usecases/ListAdminCoaches'
import { GetAdminCoachDetail } from '@/domain/usecases/GetAdminCoachDetail'
import { ListCoachSubscriptions } from '@/domain/usecases/ListCoachSubscriptions'
import { SetCoachSubscription } from '@/domain/usecases/SetCoachSubscription'
import { ListCoachRequests } from '@/domain/usecases/ListCoachRequests'
import { DecideCoachRequest } from '@/domain/usecases/DecideCoachRequest'
import { SetTrainerMode } from '@/domain/usecases/SetTrainerMode'
import { SetAccountBlocked } from '@/domain/usecases/SetAccountBlocked'
import { ListAdminOrganizations } from '@/domain/usecases/ListAdminOrganizations'
import { CreateAdminOrganization } from '@/domain/usecases/CreateAdminOrganization'
import { SetOrganizationOwner } from '@/domain/usecases/SetOrganizationOwner'
import { CreateCoachInvite } from '@/domain/usecases/CreateCoachInvite'
import { ListLinkTree } from '@/domain/usecases/ListLinkTree'
import { UnlinkFromOrgChart } from '@/domain/usecases/UnlinkFromOrgChart'
import { ListCoachInvites } from '@/domain/usecases/ListCoachInvites'
import { RevokeCoachInvite } from '@/domain/usecases/RevokeCoachInvite'
import type { CoachInvite } from '@/domain/entities/CoachInvite'
import type { IAdminRepository } from '@/domain/repositories/IAdminRepository'
import type { AdminOverview } from '@/domain/entities/AdminOverview'
import type { AdminCoach } from '@/domain/entities/AdminCoach'

const overview: AdminOverview = {
  totalUsers: 11, totalCoaches: 2, activeLinks: 5, pendingInvites: 1,
  signupsLast7Days: 3, workoutsLast7Days: 20, activeAthletesLast7Days: 6,
}

const coaches: AdminCoach[] = [
  { id: 'k1', email: 'k1@x.test', fullName: 'Kim', signedUpAt: '2026-11-01T10:00:00Z', activeClients: 3, pendingInvites: 1, lastActivityAt: null, isTrainer: true, blocked: false },
]

const storeWith = (repo: Partial<IAdminRepository>) => {
  const full = { isAdmin: vi.fn(), getOverview: vi.fn(), listCoaches: vi.fn(), getCoach: vi.fn(), listCoachClients: vi.fn(), listSubscriptions: vi.fn(), setSubscription: vi.fn(), listCoachRequests: vi.fn(), decideCoachRequest: vi.fn(), setTrainerMode: vi.fn(), setAccountBlocked: vi.fn(), listOrganizations: vi.fn(), createOrganization: vi.fn(), setOrganizationOwner: vi.fn(), createCoachInvite: vi.fn(), listCoachInvites: vi.fn(), revokeCoachInvite: vi.fn(), listLinkTree: vi.fn(), endTrainerLink: vi.fn(), removeFromGym: vi.fn(), cancelTrainerInvite: vi.fn(), ...repo } as IAdminRepository
  return {
    repo: full,
    store: createAdminStore({
      checkAdminAccess: new CheckAdminAccess(full),
      getAdminOverview: new GetAdminOverview(full),
      listAdminCoaches: new ListAdminCoaches(full),
      getAdminCoachDetail: new GetAdminCoachDetail(full),
      listCoachSubscriptions: new ListCoachSubscriptions(full),
      setCoachSubscription: new SetCoachSubscription(full),
      listCoachRequests: new ListCoachRequests(full),
      decideCoachRequest: new DecideCoachRequest(full),
      setTrainerMode: new SetTrainerMode(full),
      setAccountBlocked: new SetAccountBlocked(full),
      listOrganizations: new ListAdminOrganizations(full),
      createOrganization: new CreateAdminOrganization(full),
      setOrganizationOwner: new SetOrganizationOwner(full),
      createCoachInvite: new CreateCoachInvite(full),
      listLinkTree: new ListLinkTree(full),
      unlinkFromOrgChart: new UnlinkFromOrgChart(full),
      listCoachInvites: new ListCoachInvites(full),
      revokeCoachInvite: new RevokeCoachInvite(full),
    }),
  }
}

describe('adminStore (P33.1)', () => {
  it('asks once per session, sharing a request in flight, unless forced', async () => {
    const { repo, store } = storeWith({ isAdmin: vi.fn().mockResolvedValue(true) })
    expect(store.getState().isAdmin).toBeNull()
    const [a, b] = await Promise.all([store.getState().checkAccess(), store.getState().checkAccess()])
    expect([a, b]).toEqual([true, true])
    await store.getState().checkAccess()
    expect(repo.isAdmin).toHaveBeenCalledTimes(1)
    await store.getState().checkAccess(true)
    expect(repo.isAdmin).toHaveBeenCalledTimes(2)
    expect(store.getState().isAdmin).toBe(true)
  })

  it('treats a failed check as "not admin"', async () => {
    const { store } = storeWith({ isAdmin: vi.fn().mockRejectedValue(new Error('offline')) })
    expect(await store.getState().checkAccess()).toBe(false)
    expect(store.getState().isAdmin).toBe(false)
  })

  it('loads the overview and keeps the error when it fails', async () => {
    const ok = storeWith({ getOverview: vi.fn().mockResolvedValue(overview) })
    await ok.store.getState().fetchOverview()
    expect(ok.store.getState()).toMatchObject({ overview, loading: false, error: null })

    const failing = storeWith({ getOverview: vi.fn().mockRejectedValue(new Error('Not allowed')) })
    await failing.store.getState().fetchOverview()
    expect(failing.store.getState()).toMatchObject({ overview: null, loading: false, error: 'Not allowed' })
  })

  it('loads the coaches (P33.2) and keeps their error apart from the overview\'s', async () => {
    const ok = storeWith({ listCoaches: vi.fn().mockResolvedValue(coaches) })
    await ok.store.getState().fetchCoaches()
    expect(ok.store.getState()).toMatchObject({ coaches, coachesLoading: false, coachesError: null, error: null })

    const failing = storeWith({ listCoaches: vi.fn().mockRejectedValue(new Error('Not allowed')) })
    await failing.store.getState().fetchCoaches()
    expect(failing.store.getState()).toMatchObject({ coaches: null, coachesLoading: false, coachesError: 'Not allowed', error: null })
  })

  it('loads a coach with their clients (P33.3); null for an unknown account', async () => {
    const profile = { id: 'k1', email: 'k1@x.test', fullName: 'Kim', isTrainer: true, signedUpAt: '2026-11-01T10:00:00Z',
      activeClients: 1, pendingInvites: 0, clientPlans: 2, templates: 1, planEditsLast30Days: 3, feedbackLast30Days: 4, lastActivityAt: null , blocked: false, isAdmin: false}
    const clients = [{ id: 'c1', email: 'c1@x.test', fullName: null, linkedSince: '2026-11-02T10:00:00Z', workoutsLast30Days: 5, lastWorkoutAt: null }]
    const { repo, store } = storeWith({
      getCoach: vi.fn(async (id: string) => (id === 'k1' ? profile : null)),
      listCoachClients: vi.fn().mockResolvedValue(clients),
    })
    await store.getState().fetchCoachDetail('k1')
    expect(repo.listCoachClients).toHaveBeenCalledWith('k1')
    expect(store.getState().coachDetail).toEqual({ coachId: 'k1', detail: { coach: profile, clients } })
    await store.getState().fetchCoachDetail('gone')
    expect(store.getState()).toMatchObject({ coachDetail: { coachId: 'gone', detail: null }, coachDetailLoading: false })
  })

  it('drops a slow answer for a coach the admin already left, and keeps the error', async () => {
    let finishFirst: (v: null) => void = () => {}
    const getCoach = vi.fn()
      .mockReturnValueOnce(new Promise((resolve) => { finishFirst = resolve }))
      .mockResolvedValueOnce(null)
    const { store } = storeWith({ getCoach, listCoachClients: vi.fn().mockResolvedValue([]) })
    const first = store.getState().fetchCoachDetail('a')
    await store.getState().fetchCoachDetail('b')
    finishFirst(null)
    await first
    expect(store.getState().coachDetail?.coachId).toBe('b')

    const failing = storeWith({ getCoach: vi.fn().mockRejectedValue(new Error('Not allowed')), listCoachClients: vi.fn().mockResolvedValue([]) })
    await failing.store.getState().fetchCoachDetail('a')
    expect(failing.store.getState()).toMatchObject({ coachDetail: null, coachDetailLoading: false, coachDetailError: 'Not allowed' })
  })

  it('loads payment records by coach, and a save updates that coach only (P33.4)', async () => {
    const sub = (coachId: string, status: 'active' | 'past_due') =>
      ({ coachId, plan: null, status, paidUntil: null, note: null, updatedAt: '2026-12-01T00:00:00Z' })
    const { store } = storeWith({
      listSubscriptions: vi.fn().mockResolvedValue([sub('a', 'active'), sub('b', 'past_due')]),
      setSubscription: vi.fn(async (input) => ({ ...sub(input.coachId, input.status), plan: input.plan })),
    })
    await store.getState().fetchSubscriptions()
    expect(Object.keys(store.getState().subscriptions ?? {})).toEqual(['a', 'b'])
    await store.getState().saveSubscription({ coachId: 'b', plan: 'Pro', status: 'active', paidUntil: null, note: null })
    expect(store.getState().subscriptions?.b).toMatchObject({ status: 'active', plan: 'Pro' })
    expect(store.getState().subscriptions?.a?.status).toBe('active')
  })

  it('keeps a failed load as an error, and lets a failed save reach the form', async () => {
    const { store } = storeWith({
      listSubscriptions: vi.fn().mockRejectedValue(new Error('Not allowed')),
      setSubscription: vi.fn().mockRejectedValue(new Error('Not allowed')),
    })
    await store.getState().fetchSubscriptions()
    expect(store.getState()).toMatchObject({ subscriptions: null, subscriptionsError: 'Not allowed' })
    await expect(store.getState().saveSubscription({ coachId: 'a', plan: null, status: 'trial', paidUntil: null, note: null })).rejects.toThrow('Not allowed')
  })

  it('reset forgets the access and the data (sign-out)', async () => {
    const { store } = storeWith({
      isAdmin: vi.fn().mockResolvedValue(true),
      getOverview: vi.fn().mockResolvedValue(overview),
      listCoaches: vi.fn().mockResolvedValue(coaches),
    })
    await store.getState().checkAccess()
    await store.getState().fetchOverview()
    await store.getState().fetchCoaches()
    store.getState().reset()
    expect(store.getState()).toMatchObject({ isAdmin: null, overview: null, error: null, coaches: null, coachesError: null, coachDetail: null, subscriptions: null })
  })
})

describe('adminStore coach requests (P35.1)', () => {
  const requests = [
    { userId: 'u1', email: 'u1@x.test', fullName: 'Uma', requestedAt: '2026-12-16T10:00:00Z' },
    { userId: 'u2', email: 'u2@x.test', fullName: null, requestedAt: '2026-12-16T11:00:00Z' },
  ]

  it('loads pending requests and keeps the error when it fails', async () => {
    const ok = storeWith({ listCoachRequests: vi.fn().mockResolvedValue(requests) })
    await ok.store.getState().fetchCoachRequests()
    expect(ok.store.getState().coachRequests).toEqual(requests)
    const ko = storeWith({ listCoachRequests: vi.fn().mockRejectedValue(new Error('Not allowed')) })
    await ko.store.getState().fetchCoachRequests()
    expect(ko.store.getState()).toMatchObject({ coachRequests: null, coachRequestsError: 'Not allowed' })
  })

  it('approving removes the request and refreshes the numbers and coaches', async () => {
    const { repo, store } = storeWith({
      listCoachRequests: vi.fn().mockResolvedValue(requests),
      decideCoachRequest: vi.fn().mockResolvedValue('approved'),
      getOverview: vi.fn().mockResolvedValue(overview),
      listCoaches: vi.fn().mockResolvedValue(coaches),
    })
    await store.getState().fetchCoachRequests()
    await store.getState().decideCoachRequest('u1', true)
    expect(repo.decideCoachRequest).toHaveBeenCalledWith('u1', true)
    expect(store.getState().coachRequests?.map((r) => r.userId)).toEqual(['u2'])
    expect(repo.getOverview).toHaveBeenCalledTimes(1)
    expect(repo.listCoaches).toHaveBeenCalledTimes(1)
  })

  it('declining refreshes nothing; a failure keeps the request and throws', async () => {
    const { repo, store } = storeWith({
      listCoachRequests: vi.fn().mockResolvedValue(requests),
      decideCoachRequest: vi.fn().mockResolvedValueOnce('declined').mockRejectedValueOnce(new Error('offline')),
    })
    await store.getState().fetchCoachRequests()
    await store.getState().decideCoachRequest('u1', false)
    expect(repo.listCoaches).not.toHaveBeenCalled()
    await expect(store.getState().decideCoachRequest('u2', true)).rejects.toThrow('offline')
    expect(store.getState().coachRequests?.map((r) => r.userId)).toEqual(['u2'])
  })
})

describe('adminStore account actions (P33.5)', () => {
  const profile = { id: 'k1', email: 'k1@x.test', fullName: 'Kim', isTrainer: true, signedUpAt: '2026-11-01T10:00:00Z',
    activeClients: 1, pendingInvites: 0, clientPlans: 2, templates: 1, planEditsLast30Days: 3, feedbackLast30Days: 4, lastActivityAt: null,
    blocked: false, isAdmin: false }

  const loaded = async (repo: Partial<IAdminRepository>) => {
    const s = storeWith({
      getCoach: vi.fn().mockResolvedValue(profile),
      listCoachClients: vi.fn().mockResolvedValue([]),
      listCoaches: vi.fn().mockResolvedValue(coaches.map((c) => ({ ...c, id: 'k1' }))),
      getOverview: vi.fn().mockResolvedValue(overview),
      ...repo,
    })
    await s.store.getState().fetchCoachDetail('k1')
    await s.store.getState().fetchCoaches()
    return s
  }

  it('revoking updates the detail and the list, and refreshes the numbers', async () => {
    const { repo, store } = await loaded({ setTrainerMode: vi.fn().mockResolvedValue(false) })
    await store.getState().setTrainerMode('k1', false)
    expect(repo.setTrainerMode).toHaveBeenCalledWith('k1', false)
    expect(store.getState().coachDetail?.detail?.coach.isTrainer).toBe(false)
    expect(store.getState().coaches?.[0]?.isTrainer).toBe(false)
    expect(repo.getOverview).toHaveBeenCalledTimes(1)
  })

  it('blocking marks the account blocked; a failure changes nothing and throws', async () => {
    const { store } = await loaded({
      setAccountBlocked: vi.fn().mockResolvedValueOnce(true).mockRejectedValueOnce(new Error('An admin cannot be blocked')),
    })
    await store.getState().setAccountBlocked('k1', true)
    expect(store.getState().coachDetail?.detail?.coach.blocked).toBe(true)
    expect(store.getState().coaches?.[0]?.blocked).toBe(true)
    await expect(store.getState().setAccountBlocked('k1', false)).rejects.toThrow('An admin cannot be blocked')
    expect(store.getState().coachDetail?.detail?.coach.blocked).toBe(true)
  })
})

describe('adminStore gyms (P36.1)', () => {
  const iron = { id: 'o1', name: 'Iron Gym', createdAt: '2026-12-17T10:00:00Z', owner: null, coaches: 0, members: 0 }

  it('lists gyms and keeps the error when it fails', async () => {
    const ok = storeWith({ listOrganizations: vi.fn().mockResolvedValue([iron]) })
    await ok.store.getState().fetchOrganizations()
    expect(ok.store.getState().organizations).toEqual([iron])
    const ko = storeWith({ listOrganizations: vi.fn().mockRejectedValue(new Error('Not allowed')) })
    await ko.store.getState().fetchOrganizations()
    expect(ko.store.getState()).toMatchObject({ organizations: null, organizationsError: 'Not allowed' })
  })

  it('creates a gym with a trimmed name and a normalised owner email, then reloads', async () => {
    const { repo, store } = storeWith({ createOrganization: vi.fn().mockResolvedValue({ id: 'o1', name: 'Iron Gym', logoPath: null }), listOrganizations: vi.fn().mockResolvedValue([iron]) })
    await store.getState().createOrganization({ name: '  Iron Gym ', ownerEmail: ' Owner@X.test ' })
    expect(repo.createOrganization).toHaveBeenCalledWith({ name: 'Iron Gym', ownerEmail: 'owner@x.test' })
    await store.getState().createOrganization({ name: 'Box', ownerEmail: '  ' })
    expect(repo.createOrganization).toHaveBeenLastCalledWith({ name: 'Box', ownerEmail: null })
    expect(repo.listOrganizations).toHaveBeenCalledTimes(2)
  })

  it('refuses a missing name, a long name or a bad email before reaching the database', async () => {
    const { repo, store } = storeWith({})
    await expect(store.getState().createOrganization({ name: ' ', ownerEmail: null })).rejects.toMatchObject({ code: 'gymNameRequired' })
    await expect(store.getState().createOrganization({ name: 'x'.repeat(81), ownerEmail: null })).rejects.toMatchObject({ code: 'gymNameTooLong' })
    await expect(store.getState().createOrganization({ name: 'Iron', ownerEmail: 'not-an-email' })).rejects.toMatchObject({ code: 'invalidEmail' })
    await expect(store.getState().setOrganizationOwner('o1', '')).rejects.toMatchObject({ code: 'invalidEmail' })
    expect(repo.createOrganization).not.toHaveBeenCalled()
    expect(repo.setOrganizationOwner).not.toHaveBeenCalled()
  })

  it('links an owner, then reloads; a refusal throws', async () => {
    const { repo, store } = storeWith({
      setOrganizationOwner: vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('That account already owns a gym')),
      listOrganizations: vi.fn().mockResolvedValue([iron]),
    })
    await store.getState().setOrganizationOwner('o1', 'Kim@X.test')
    expect(repo.setOrganizationOwner).toHaveBeenCalledWith('o1', 'kim@x.test')
    expect(repo.listOrganizations).toHaveBeenCalledTimes(1)
    await expect(store.getState().setOrganizationOwner('o1', 'kim@x.test')).rejects.toThrow('already owns a gym')
  })
})

describe('adminStore coach invites (P35.2)', () => {
  const invite = (id: string, status: CoachInvite['status'] = 'open'): CoachInvite => ({
    id, code: `CODE${id}`, label: null, status, createdAt: '2026-12-22T10:00:00Z', expiresAt: '2027-01-05T10:00:00Z', closedAt: null, usedBy: null,
  })

  it('creates a link with a trimmed label (none when blank) and puts it first', async () => {
    const { repo, store } = storeWith({ createCoachInvite: vi.fn().mockImplementation(async (label) => ({ ...invite('new'), label })) })
    store.setState({ coachInvites: [invite('old')] })
    const created = await store.getState().createCoachInvite('  @juan on IG ')
    expect(repo.createCoachInvite).toHaveBeenCalledWith('@juan on IG')
    expect(created.label).toBe('@juan on IG')
    expect(store.getState().coachInvites?.map((i) => i.id)).toEqual(['new', 'old'])
    await store.getState().createCoachInvite('   ')
    expect(repo.createCoachInvite).toHaveBeenLastCalledWith(null)
  })

  it('revoking reloads the list; a failed load keeps its error', async () => {
    const list = vi.fn().mockResolvedValueOnce([invite('a', 'revoked')]).mockRejectedValueOnce(new Error('offline'))
    const { repo, store } = storeWith({ listCoachInvites: list, revokeCoachInvite: vi.fn().mockResolvedValue(undefined) })
    await store.getState().revokeCoachInvite('a')
    expect(repo.revokeCoachInvite).toHaveBeenCalledWith('a')
    expect(store.getState().coachInvites?.[0]?.status).toBe('revoked')
    await store.getState().fetchCoachInvites()
    expect(store.getState().coachInvitesError).toBe('offline')
  })

  it('a refused creation throws for the form and leaves the list alone', async () => {
    const { store } = storeWith({ createCoachInvite: vi.fn().mockRejectedValue(new Error('Not allowed')) })
    store.setState({ coachInvites: [invite('old')] })
    await expect(store.getState().createCoachInvite('x')).rejects.toThrow('Not allowed')
    expect(store.getState().coachInvites).toHaveLength(1)
  })
})

describe('adminStore org chart (P39.2)', () => {
  it('loads the rows, and keeps the error when it fails', async () => {
    const rows = [{ kind: 'unlinked', linkId: null, org: null, coach: null, person: null, inviteEmail: null, linkedOn: '2026-12-01' }]
    const listLinkTree = vi.fn().mockResolvedValueOnce(rows).mockRejectedValueOnce(new Error('Not allowed'))
    const { store } = storeWith({ listLinkTree })
    await store.getState().fetchLinkTree()
    expect(store.getState()).toMatchObject({ linkTree: rows, linkTreeLoading: false, linkTreeError: null })
    await store.getState().fetchLinkTree()
    expect(store.getState()).toMatchObject({ linkTree: rows, linkTreeLoading: false, linkTreeError: 'Not allowed' })
  })
})

describe('adminStore unlink (P39.3)', () => {
  const r = (over: Record<string, unknown>) => ({ kind: 'coach_client', linkId: null, org: null, coach: null, person: null, inviteEmail: null, linkedOn: '2026-12-01', ...over })
  const rows = [
    r({ kind: 'coach_client', linkId: 'l1', person: { id: 'ana' } }),
    r({ kind: 'coach_client', linkId: 'l2', person: { id: 'ben' } }),
    r({ kind: 'gym', org: { id: 'g1', name: 'Iron' } }),
    r({ kind: 'gym_member', org: { id: 'g1', name: 'Iron' }, person: { id: 'mia' } }),
    r({ kind: 'pending_invite', linkId: 'i1' }),
  ]

  it('calls the right RPC per kind, drops the row at once, then reloads the chart', async () => {
    const listLinkTree = vi.fn().mockReturnValue(new Promise(() => {})) // the reload stays in flight
    const { repo, store } = storeWith({ listLinkTree, endTrainerLink: vi.fn().mockResolvedValue(undefined), removeFromGym: vi.fn().mockResolvedValue(undefined), cancelTrainerInvite: vi.fn().mockResolvedValue(undefined) })
    store.setState({ linkTree: rows as never })
    await store.getState().unlink({ kind: 'coach_client', linkId: 'l1' })
    await store.getState().unlink({ kind: 'gym', orgId: 'g1', userId: 'mia' })
    await store.getState().unlink({ kind: 'invite', linkId: 'i1' })
    expect(repo.endTrainerLink).toHaveBeenCalledWith('l1')
    expect(repo.removeFromGym).toHaveBeenCalledWith('g1', 'mia')
    expect(repo.cancelTrainerInvite).toHaveBeenCalledWith('i1')
    expect(store.getState().linkTree?.map((x) => x.linkId ?? x.kind)).toEqual(['l2', 'gym'])
    expect(listLinkTree).toHaveBeenCalledTimes(3)
  })

  it('a refusal throws for the dialog and leaves the chart alone', async () => {
    const { store } = storeWith({ endTrainerLink: vi.fn().mockRejectedValue(new Error('Link not found or already ended')), listLinkTree: vi.fn() })
    store.setState({ linkTree: rows as never })
    await expect(store.getState().unlink({ kind: 'coach_client', linkId: 'l1' })).rejects.toThrow('already ended')
    expect(store.getState().linkTree).toHaveLength(5)
  })
})

describe('adminStore access from the org chart (P39.4)', () => {
  it('revokes or blocks through the P33.5 actions, then reloads the chart', async () => {
    const setTrainerMode = vi.fn().mockResolvedValue(false)
    const setAccountBlocked = vi.fn().mockResolvedValue(true)
    const listLinkTree = vi.fn().mockResolvedValue([])
    const { store } = storeWith({ setTrainerMode, setAccountBlocked, listLinkTree, getOverview: vi.fn().mockResolvedValue(overview) })
    await store.getState().setAccessFromChart('k1', { trainer: false })
    expect(setTrainerMode).toHaveBeenCalledWith('k1', false)
    await store.getState().setAccessFromChart('u1', { blocked: true })
    expect(setAccountBlocked).toHaveBeenCalledWith('u1', true)
    expect(listLinkTree).toHaveBeenCalledTimes(2)
  })

  it('a refusal throws and the chart is not reloaded', async () => {
    const listLinkTree = vi.fn()
    const { store } = storeWith({ setAccountBlocked: vi.fn().mockRejectedValue(new Error('An admin cannot be blocked')), listLinkTree })
    await expect(store.getState().setAccessFromChart('a1', { blocked: true })).rejects.toThrow('An admin cannot be blocked')
    expect(listLinkTree).not.toHaveBeenCalled()
  })
})
