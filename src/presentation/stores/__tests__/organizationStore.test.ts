import { describe, it, expect, vi } from 'vitest'
import { createOrganizationStore } from '../organizationStore'
import { GetMyOrganizations } from '@/domain/usecases/GetMyOrganizations'
import { GetGymInvites } from '@/domain/usecases/GetGymInvites'
import { CreateGymInvite } from '@/domain/usecases/CreateGymInvite'
import { RevokeGymInvite } from '@/domain/usecases/RevokeGymInvite'
import { LookupGymInvite } from '@/domain/usecases/LookupGymInvite'
import { JoinGym } from '@/domain/usecases/JoinGym'
import { LeaveGym } from '@/domain/usecases/LeaveGym'
import { GetGymPeople } from '@/domain/usecases/GetGymPeople'
import { RemoveGymPerson } from '@/domain/usecases/RemoveGymPerson'
import { RenameGym } from '@/domain/usecases/RenameGym'
import type { IOrganizationRepository } from '@/domain/repositories/IOrganizationRepository'

const iron = { organization: { id: 'o1', name: 'Iron Gym', logoPath: null }, role: 'owner' as const, joinedAt: '2026-12-16T10:00:00Z' }
const memberLink = { id: 'i1', orgId: 'o1', role: 'member' as const, code: 'ABC123', expiresAt: null }
const ana = { userId: 'u1', email: 'ana@x.test', fullName: 'Ana', role: 'member' as const, joinedAt: '2026-12-17T10:00:00Z' }

const storeWith = (repo: Partial<IOrganizationRepository>) => {
  const full = {
    listMyMemberships: vi.fn().mockResolvedValue([]),
    listInvites: vi.fn().mockResolvedValue([]),
    createInvite: vi.fn(),
    revokeInvite: vi.fn(),
    lookupInvite: vi.fn(),
    join: vi.fn(),
    leave: vi.fn(),
    listPeople: vi.fn().mockResolvedValue([]),
    removePerson: vi.fn(),
    getMemberActivity: vi.fn().mockResolvedValue([]),
    listActions: vi.fn().mockResolvedValue([]),
    rename: vi.fn(),
    ...repo,
  } as IOrganizationRepository
  return {
    repo: full,
    store: createOrganizationStore({
      getMyOrganizations: new GetMyOrganizations(full),
      getGymInvites: new GetGymInvites(full),
      createGymInvite: new CreateGymInvite(full),
      revokeGymInvite: new RevokeGymInvite(full),
      lookupGymInvite: new LookupGymInvite(full),
      joinGym: new JoinGym(full),
      leaveGym: new LeaveGym(full),
      getGymPeople: new GetGymPeople(full),
      removeGymPerson: new RemoveGymPerson(full),
      renameGym: new RenameGym(full),
    }),
  }
}

describe('organizationStore (P36.1)', () => {
  it('loads the user\'s memberships', async () => {
    const { store } = storeWith({ listMyMemberships: vi.fn().mockResolvedValue([iron]) })
    await store.getState().fetch()
    expect(store.getState()).toMatchObject({ memberships: [iron], error: null })
  })

  it('keeps the error when loading fails', async () => {
    const { store } = storeWith({ listMyMemberships: vi.fn().mockRejectedValue(new Error('offline')) })
    await store.getState().fetch()
    expect(store.getState()).toMatchObject({ memberships: null, error: 'offline' })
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

describe('organizationStore joining and managing (P36.2)', () => {
  it('loads a gym\'s links and people together; another gym never shows while loading', async () => {
    const { store } = storeWith({ listInvites: vi.fn().mockResolvedValue([memberLink]), listPeople: vi.fn().mockResolvedValue([ana]) })
    await store.getState().fetchManagement('o1')
    expect(store.getState().management).toEqual({ orgId: 'o1', invites: [memberLink], people: [ana] })
    const slow = storeWith({ listInvites: vi.fn().mockReturnValue(new Promise(() => {})) })
    slow.store.setState({ management: { orgId: 'o1', invites: [memberLink], people: [ana] } })
    void slow.store.getState().fetchManagement('o2')
    expect(slow.store.getState().management).toBeNull()
  })

  it('creates, turns off links and removes people, reloading after each', async () => {
    const { repo, store } = storeWith({ createInvite: vi.fn().mockResolvedValue(memberLink), revokeInvite: vi.fn(), removePerson: vi.fn() })
    await store.getState().createInvite('o1', 'member')
    expect(repo.createInvite).toHaveBeenCalledWith('o1', 'member')
    await store.getState().revokeInvite('o1', 'i1')
    expect(repo.revokeInvite).toHaveBeenCalledWith('i1')
    await store.getState().removePerson('o1', 'u1')
    expect(repo.removePerson).toHaveBeenCalledWith('o1', 'u1')
    expect(repo.listPeople).toHaveBeenCalledTimes(3)
  })

  it('joins with a trimmed code and reloads the user\'s gyms; leaving reloads too', async () => {
    const { repo, store } = storeWith({ join: vi.fn().mockResolvedValue('coach'), listMyMemberships: vi.fn().mockResolvedValue([iron]) })
    await expect(store.getState().join('  ABC123 ')).resolves.toBe('coach')
    expect(repo.join).toHaveBeenCalledWith('ABC123')
    expect(store.getState().memberships).toEqual([iron])
    await store.getState().leave('o1')
    expect(repo.leave).toHaveBeenCalledWith('o1')
    expect(repo.listMyMemberships).toHaveBeenCalledTimes(2)
  })

  it('an empty code looks nothing up; a refusal throws for the page to show', async () => {
    const { repo, store } = storeWith({ join: vi.fn().mockRejectedValue(new Error('This gym link is no longer valid')) })
    await expect(store.getState().lookupInvite('  ')).resolves.toBeNull()
    expect(repo.lookupInvite).not.toHaveBeenCalled()
    await expect(store.getState().join('ABC')).rejects.toThrow('no longer valid')
  })
})

describe('organizationStore renaming (P36.7a)', () => {
  it('renames the gym, trimmed, and updates it in the user\'s gyms', async () => {
    const rename = vi.fn().mockResolvedValue({ id: 'o1', name: 'Iron Gym Centro', logoPath: null })
    const { store } = storeWith({ rename })
    store.setState({ memberships: [iron] })
    await store.getState().rename('o1', '  Iron Gym Centro ')
    expect(rename).toHaveBeenCalledWith('o1', 'Iron Gym Centro')
    expect(store.getState().memberships?.[0]?.organization.name).toBe('Iron Gym Centro')
  })

  it('refuses an empty or too-long name before calling the server', async () => {
    const rename = vi.fn()
    const { store } = storeWith({ rename })
    await expect(store.getState().rename('o1', '   ')).rejects.toMatchObject({ code: 'gymNameRequired' })
    await expect(store.getState().rename('o1', 'a'.repeat(81))).rejects.toMatchObject({ code: 'gymNameTooLong' })
    expect(rename).not.toHaveBeenCalled()
  })
})
