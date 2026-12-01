import { describe, it, expect, vi } from 'vitest'
import { GetCurrentProfile } from '../GetCurrentProfile'
import { EnableTrainerMode } from '../EnableTrainerMode'
import { UpdateProfile, MAX_FULL_NAME_LENGTH } from '../UpdateProfile'
import type { IProfileRepository } from '../../repositories/IProfileRepository'
import type { UserProfile } from '../../entities/UserProfile'

const profile: UserProfile = { id: 'u-1', email: 'me@example.com', fullName: 'Me', isTrainer: false }

const mockRepo = (): IProfileRepository => ({
  getCurrentProfile: vi.fn().mockResolvedValue(profile),
  updateProfile: vi.fn().mockImplementation(async ({ fullName }) => ({ ...profile, fullName })),
  enableTrainerMode: vi.fn().mockResolvedValue({ ...profile, isTrainer: true }),
})

describe('GetCurrentProfile', () => {
  it('returns the repository profile', async () => {
    const repo = mockRepo()
    await expect(new GetCurrentProfile(repo).execute()).resolves.toEqual(profile)
  })
})

describe('EnableTrainerMode', () => {
  it('delegates to the repository', async () => {
    const repo = mockRepo()
    const result = await new EnableTrainerMode(repo).execute()
    expect(repo.enableTrainerMode).toHaveBeenCalledTimes(1)
    expect(result.isTrainer).toBe(true)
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
