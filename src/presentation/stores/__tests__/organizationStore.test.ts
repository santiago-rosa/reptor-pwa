import { describe, it, expect, vi } from 'vitest'
import { createOrganizationStore } from '../organizationStore'
import { GetMyOrganizations } from '@/domain/usecases/GetMyOrganizations'
import { CanCreateOrganization } from '@/domain/usecases/CanCreateOrganization'
import { CreateOrganization } from '@/domain/usecases/CreateOrganization'
import type { IOrganizationRepository } from '@/domain/repositories/IOrganizationRepository'

const iron = { organization: { id: 'o1', name: 'Iron Gym', logoPath: null }, role: 'owner' as const, joinedAt: '2026-12-16T10:00:00Z' }

const storeWith = (repo: Partial<IOrganizationRepository>) => {
  const full = { listMyMemberships: vi.fn().mockResolvedValue([]), canCreate: vi.fn().mockResolvedValue(false), create: vi.fn(), ...repo } as IOrganizationRepository
  return {
    repo: full,
    store: createOrganizationStore({
      getMyOrganizations: new GetMyOrganizations(full),
      canCreateOrganization: new CanCreateOrganization(full),
      createOrganization: new CreateOrganization(full),
    }),
  }
}

describe('organizationStore (P36.1)', () => {
  it('loads memberships and the permission together', async () => {
    const { store } = storeWith({ listMyMemberships: vi.fn().mockResolvedValue([iron]), canCreate: vi.fn().mockResolvedValue(true) })
    await store.getState().fetch()
    expect(store.getState()).toMatchObject({ memberships: [iron], canCreate: true, error: null })
  })

  it('keeps the error when loading fails', async () => {
    const { store } = storeWith({ canCreate: vi.fn().mockRejectedValue(new Error('offline')) })
    await store.getState().fetch()
    expect(store.getState()).toMatchObject({ memberships: null, error: 'offline' })
  })

  it('creates with a trimmed name, then reloads; invalid names never reach the database', async () => {
    const create = vi.fn().mockResolvedValue(iron.organization)
    const { repo, store } = storeWith({ create, listMyMemberships: vi.fn().mockResolvedValue([iron]) })
    await expect(store.getState().create('   ')).rejects.toMatchObject({ code: 'gymNameRequired' })
    await expect(store.getState().create('x'.repeat(81))).rejects.toMatchObject({ code: 'gymNameTooLong' })
    expect(create).not.toHaveBeenCalled()
    await store.getState().create('  Iron Gym ')
    expect(create).toHaveBeenCalledWith('Iron Gym')
    expect(repo.listMyMemberships).toHaveBeenCalled()
    expect(store.getState().memberships).toEqual([iron])
  })

  it('reset drops an answer still in flight (sign-out)', async () => {
    let resolve!: (v: typeof iron[]) => void
    const { store } = storeWith({ listMyMemberships: vi.fn().mockReturnValue(new Promise((r) => (resolve = r))) })
    const pending = store.getState().fetch()
    store.getState().reset()
    resolve([iron])
    await pending
    expect(store.getState().memberships).toBeNull()
  })
})
