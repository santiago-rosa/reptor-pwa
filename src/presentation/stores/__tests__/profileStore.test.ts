import { describe, it, expect, vi } from 'vitest'
import type { StateStorage } from 'zustand/middleware'
import { createProfileStore } from '../profileStore'
import { GetCurrentProfile } from '@/domain/usecases/GetCurrentProfile'
import { GetCoachAccess } from '@/domain/usecases/GetCoachAccess'
import { RequestCoachAccess } from '@/domain/usecases/RequestCoachAccess'
import { UpdateProfile } from '@/domain/usecases/UpdateProfile'
import { LookupCoachInvite } from '@/domain/usecases/LookupCoachInvite'
import { AcceptCoachInvite } from '@/domain/usecases/AcceptCoachInvite'
import type { IProfileRepository } from '@/domain/repositories/IProfileRepository'
import type { UserProfile } from '@/domain/entities/UserProfile'

const createMemoryStorage = (): StateStorage => {
  const map = new Map<string, string>()
  return {
    getItem: (name) => map.get(name) ?? null,
    setItem: (name, value) => { map.set(name, value) },
    removeItem: (name) => { map.delete(name) },
  }
}

const profile: UserProfile = { id: 'u-1', email: 'me@example.com', fullName: 'Me', isTrainer: false }

const setupStore = (repo: Partial<IProfileRepository>) => {
  const full = {
    getCurrentProfile: vi.fn().mockResolvedValue(profile),
    updateProfile: vi.fn(),
    getCoachAccess: vi.fn().mockResolvedValue('none'),
    requestCoachAccess: vi.fn().mockResolvedValue('pending'),
    lookupCoachInvite: vi.fn().mockResolvedValue(null),
    acceptCoachInvite: vi.fn().mockResolvedValue('approved'),
    ...repo,
  } as IProfileRepository
  const store = createProfileStore(
    {
      getCurrentProfile: new GetCurrentProfile(full),
      getCoachAccess: new GetCoachAccess(full),
      requestCoachAccess: new RequestCoachAccess(full),
      lookupCoachInvite: new LookupCoachInvite(full),
      acceptCoachInvite: new AcceptCoachInvite(full),
      updateProfile: new UpdateProfile(full),
    },
    createMemoryStorage()
  )
  return { store, repo: full }
}

describe('useProfileStore', () => {
  it('fetches and caches the profile', async () => {
    const { store, repo } = setupStore({})
    await store.getState().fetchProfile('u-1')
    expect(store.getState().profile).toEqual(profile)
    expect(store.getState().hasFetched).toBe(true)

    await store.getState().fetchProfile('u-1')
    expect(repo.getCurrentProfile).toHaveBeenCalledTimes(1)

    await store.getState().fetchProfile('u-1', true)
    expect(repo.getCurrentProfile).toHaveBeenCalledTimes(2)
  })

  it('drops a cached profile that belongs to another user before fetching', async () => {
    let resolve!: (p: UserProfile) => void
    const { store } = setupStore({
      getCurrentProfile: vi.fn().mockReturnValue(new Promise<UserProfile>((r) => { resolve = r })),
    })
    store.setState({ profile: { ...profile, id: 'someone-else' }, hasFetched: true })

    const pending = store.getState().fetchProfile('u-1')
    expect(store.getState().profile).toBeNull()

    resolve(profile)
    await pending
    expect(store.getState().profile?.id).toBe('u-1')
  })

  it('ignores a result for a different user (auth changed mid-flight)', async () => {
    const { store } = setupStore({
      getCurrentProfile: vi.fn().mockResolvedValue({ ...profile, id: 'u-2' }),
    })
    await store.getState().fetchProfile('u-1')
    expect(store.getState().profile).toBeNull()
    expect(store.getState().loading).toBe(false)
  })

  it('keeps the cached profile without an error when offline', async () => {
    const { store } = setupStore({
      getCurrentProfile: vi.fn().mockRejectedValue(new Error('Failed to fetch')),
    })
    store.setState({ profile })
    await store.getState().fetchProfile('u-1')
    expect(store.getState().profile).toEqual(profile)
    expect(store.getState().error).toBeNull()
  })

  it('surfaces an error when there is no cached profile', async () => {
    const { store } = setupStore({
      getCurrentProfile: vi.fn().mockRejectedValue(new Error('Failed to fetch')),
    })
    await store.getState().fetchProfile('u-1')
    expect(store.getState().error).toBe('Failed to fetch')
  })

  it('requestCoachAccess records the pending state (P35.1)', async () => {
    const { store, repo } = setupStore({})
    await store.getState().fetchProfile('u-1')
    await expect(store.getState().requestCoachAccess()).resolves.toBe('pending')
    expect(store.getState().coachAccess).toBe('pending')
    expect(repo.getCurrentProfile).toHaveBeenCalledTimes(1)
  })

  it('requestCoachAccess rethrows so the page can show it', async () => {
    const { store } = setupStore({ requestCoachAccess: vi.fn().mockRejectedValue(new Error('denied')) })
    await expect(store.getState().requestCoachAccess()).rejects.toThrow('denied')
    expect(store.getState().coachAccess).toBeNull()
  })

  it('reloads the profile once the admin has approved (P35.1)', async () => {
    const getCurrentProfile = vi
      .fn()
      .mockResolvedValueOnce(profile)
      .mockResolvedValueOnce({ ...profile, isTrainer: true })
    const { store } = setupStore({ getCurrentProfile, getCoachAccess: vi.fn().mockResolvedValue('approved') })
    await store.getState().fetchProfile('u-1')
    await store.getState().fetchCoachAccess()
    expect(store.getState().coachAccess).toBe('approved')
    expect(store.getState().profile?.isTrainer).toBe(true)
  })

  it('keeps quiet when coach access cannot be read (offline)', async () => {
    const { store } = setupStore({ getCoachAccess: vi.fn().mockRejectedValue(new TypeError('Failed to fetch')) })
    await store.getState().fetchProfile('u-1')
    await store.getState().fetchCoachAccess()
    expect(store.getState()).toMatchObject({ coachAccess: null, error: null })
  })

  it('updateFullName validates via the use case', async () => {
    const { store, repo } = setupStore({
      updateProfile: vi.fn().mockResolvedValue({ ...profile, fullName: 'Coach' }),
    })
    await expect(store.getState().updateFullName('  ')).rejects.toThrow('Name cannot be empty')
    await store.getState().updateFullName('Coach')
    expect(repo.updateProfile).toHaveBeenCalledWith({ fullName: 'Coach' })
    expect(store.getState().profile?.fullName).toBe('Coach')
  })

  it('reset clears everything', async () => {
    const { store } = setupStore({})
    await store.getState().fetchProfile('u-1')
    store.getState().reset()
    expect(store.getState()).toMatchObject({ profile: null, hasFetched: false, error: null, loading: false, coachAccess: null })
  })
})

describe('coach invite links (P35.2)', () => {
  it('using a link turns coach access on and reloads the profile so Trainer Mode shows now', async () => {
    const getCurrentProfile = vi.fn().mockResolvedValueOnce(profile).mockResolvedValueOnce({ ...profile, isTrainer: true })
    const { store, repo } = setupStore({ getCurrentProfile })
    await store.getState().fetchProfile('u-1')
    await store.getState().acceptCoachInvite(' ABC123 ')
    expect(repo.acceptCoachInvite).toHaveBeenCalledWith('ABC123')
    expect(store.getState().coachAccess).toBe('approved')
    expect(store.getState().profile?.isTrainer).toBe(true)
  })

  it('a refused link throws and changes nothing', async () => {
    const { store } = setupStore({ acceptCoachInvite: vi.fn().mockRejectedValue(new Error('no longer valid')) })
    await store.getState().fetchProfile('u-1')
    await expect(store.getState().acceptCoachInvite('USED')).rejects.toThrow('no longer valid')
    expect(store.getState().coachAccess).toBeNull()
    expect(store.getState().profile?.isTrainer).toBe(false)
  })

  it('looking up a blank code asks nothing', async () => {
    const { store, repo } = setupStore({})
    await expect(store.getState().lookupCoachInvite('  ')).resolves.toBeNull()
    expect(repo.lookupCoachInvite).not.toHaveBeenCalled()
  })
})
