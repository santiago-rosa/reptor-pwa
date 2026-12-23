import { describe, it, expect, vi } from 'vitest'
import { GetCurrentProfile } from '../GetCurrentProfile'
import { GetCoachAccess } from '../GetCoachAccess'
import { RequestCoachAccess } from '../RequestCoachAccess'
import { AcceptCoachInvite } from '../AcceptCoachInvite'
import { UpdateProfile, MAX_FULL_NAME_LENGTH } from '../UpdateProfile'
import type { IProfileRepository } from '../../repositories/IProfileRepository'
import type { UserProfile } from '../../entities/UserProfile'

const profile: UserProfile = { id: 'u-1', email: 'me@example.com', fullName: 'Me', isTrainer: false }

const mockRepo = (): IProfileRepository => ({
  getCurrentProfile: vi.fn().mockResolvedValue(profile),
  updateProfile: vi.fn().mockImplementation(async ({ fullName }) => ({ ...profile, fullName })),
  getCoachAccess: vi.fn().mockResolvedValue('none'),
  requestCoachAccess: vi.fn().mockResolvedValue('pending'),
  lookupCoachInvite: vi.fn().mockResolvedValue(null),
  acceptCoachInvite: vi.fn().mockResolvedValue('approved'),
})

describe('GetCurrentProfile', () => {
  it('returns the repository profile', async () => {
    const repo = mockRepo()
    await expect(new GetCurrentProfile(repo).execute()).resolves.toEqual(profile)
  })
})

describe('coach access (P35.1)', () => {
  it('reads and requests through the repository', async () => {
    const repo = mockRepo()
    await expect(new GetCoachAccess(repo).execute()).resolves.toBe('none')
    await expect(new RequestCoachAccess(repo).execute()).resolves.toBe('pending')
    expect(repo.requestCoachAccess).toHaveBeenCalledTimes(1)
  })
})

describe('UpdateProfile', () => {
  it('trims the name before saving', async () => {
    const repo = mockRepo()
    const result = await new UpdateProfile(repo).execute({ fullName: '  Coach Alex  ' })
    expect(repo.updateProfile).toHaveBeenCalledWith({ fullName: 'Coach Alex' })
    expect(result.fullName).toBe('Coach Alex')
  })

  it('rejects empty names', async () => {
    const repo = mockRepo()
    await expect(new UpdateProfile(repo).execute({ fullName: '   ' })).rejects.toThrow('Name cannot be empty')
    expect(repo.updateProfile).not.toHaveBeenCalled()
  })

  it('rejects names over the max length', async () => {
    const repo = mockRepo()
    await expect(
      new UpdateProfile(repo).execute({ fullName: 'a'.repeat(MAX_FULL_NAME_LENGTH + 1) })
    ).rejects.toThrow(`Name cannot exceed ${MAX_FULL_NAME_LENGTH} characters`)
  })
})

describe('AcceptCoachInvite (P35.2)', () => {
  it('trims the code and refuses a blank one', async () => {
    const repo = mockRepo()
    await expect(new AcceptCoachInvite(repo).execute(' AB12 ')).resolves.toBe('approved')
    expect(repo.acceptCoachInvite).toHaveBeenCalledWith('AB12')
    expect(() => new AcceptCoachInvite(repo).execute('  ')).toThrow('Invite code is required')
  })
})
