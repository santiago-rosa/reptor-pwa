import { describe, it, expect, vi } from 'vitest'
import { createOrganizationStore } from '../organizationStore'
import { GetMyOrganizations } from '@/domain/usecases/GetMyOrganizations'
import type { IOrganizationRepository } from '@/domain/repositories/IOrganizationRepository'

const iron = { organization: { id: 'o1', name: 'Iron Gym', logoPath: null }, role: 'owner' as const, joinedAt: '2026-12-16T10:00:00Z' }

const storeWith = (listMyMemberships: IOrganizationRepository['listMyMemberships']) =>
  createOrganizationStore({ getMyOrganizations: new GetMyOrganizations({ listMyMemberships }) })

describe('organizationStore (P36.1)', () => {
  it('loads the user\'s memberships', async () => {
    const store = storeWith(vi.fn().mockResolvedValue([iron]))
    await store.getState().fetch()
    expect(store.getState()).toMatchObject({ memberships: [iron], error: null })
  })

  it('keeps the error when loading fails', async () => {
    const store = storeWith(vi.fn().mockRejectedValue(new Error('offline')))
    await store.getState().fetch()
    expect(store.getState()).toMatchObject({ memberships: null, error: 'offline' })
  })

  it('reset drops an answer still in flight (sign-out)', async () => {
    let resolve!: (v: typeof iron[]) => void
    const store = storeWith(vi.fn().mockReturnValue(new Promise((r) => (resolve = r))))
    const pending = store.getState().fetch()
    store.getState().reset()
    resolve([iron])
    await pending
    expect(store.getState().memberships).toBeNull()
  })
})
