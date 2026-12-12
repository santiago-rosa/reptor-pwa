import { describe, it, expect, vi } from 'vitest'
import { createAdminStore } from '../adminStore'
import { CheckAdminAccess } from '@/domain/usecases/CheckAdminAccess'
import { GetAdminOverview } from '@/domain/usecases/GetAdminOverview'
import { ListAdminCoaches } from '@/domain/usecases/ListAdminCoaches'
import type { IAdminRepository } from '@/domain/repositories/IAdminRepository'
import type { AdminOverview } from '@/domain/entities/AdminOverview'
import type { AdminCoach } from '@/domain/entities/AdminCoach'

const overview: AdminOverview = {
  totalUsers: 11, totalCoaches: 2, activeLinks: 5, pendingInvites: 1,
  signupsLast7Days: 3, workoutsLast7Days: 20, activeAthletesLast7Days: 6,
}

const coaches: AdminCoach[] = [
  { id: 'k1', email: 'k1@x.test', fullName: 'Kim', signedUpAt: '2026-11-01T10:00:00Z', activeClients: 3, pendingInvites: 1, lastActivityAt: null },
]

const storeWith = (repo: Partial<IAdminRepository>) => {
  const full = { isAdmin: vi.fn(), getOverview: vi.fn(), listCoaches: vi.fn(), ...repo } as IAdminRepository
  return {
    repo: full,
    store: createAdminStore({
      checkAdminAccess: new CheckAdminAccess(full),
      getAdminOverview: new GetAdminOverview(full),
      listAdminCoaches: new ListAdminCoaches(full),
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
    expect(store.getState()).toMatchObject({ isAdmin: null, overview: null, error: null, coaches: null, coachesError: null })
  })
})
