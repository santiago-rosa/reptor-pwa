import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { SupabaseProfileRepository } from '../SupabaseProfileRepository'
import type { ProfileRow } from '../../types/ProfileRow'

const row: ProfileRow = {
  id: 'test-user',
  email: 'me@example.com',
  full_name: 'Me',
  is_trainer: false,
  created_at: '2026-01-01',
}

describe('SupabaseProfileRepository', () => {
  it('fetches the current user profile', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: row, error: null })
    const eq = vi.fn().mockReturnValue({ maybeSingle })
    const select = vi.fn().mockReturnValue({ eq })
    const from = vi.fn().mockReturnValue({ select })
    const repo = new SupabaseProfileRepository({ from } as unknown as SupabaseClient)

    const result = await repo.getCurrentProfile()

    expect(from).toHaveBeenCalledWith('profiles')
    expect(eq).toHaveBeenCalledWith('id', 'test-user')
    expect(result).toEqual({
      id: 'test-user',
      email: 'me@example.com',
      fullName: 'Me',
      isTrainer: false,
      createdAt: '2026-01-01',
      updatedAt: undefined,
    })
  })

  it('returns null when no profile exists', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null })
    const from = vi.fn().mockReturnValue({
      select: () => ({ eq: () => ({ maybeSingle }) }),
    })
    const repo = new SupabaseProfileRepository({ from } as unknown as SupabaseClient)
    await expect(repo.getCurrentProfile()).resolves.toBeNull()
  })

  it('throws a descriptive error on fetch failure', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } })
    const from = vi.fn().mockReturnValue({
      select: () => ({ eq: () => ({ maybeSingle }) }),
    })
    const repo = new SupabaseProfileRepository({ from } as unknown as SupabaseClient)
    await expect(repo.getCurrentProfile()).rejects.toThrow('Failed to fetch profile: boom')
  })

  const setupUpdate = (result: { data: ProfileRow | null; error: { message: string } | null }) => {
    const single = vi.fn().mockResolvedValue(result)
    const select = vi.fn().mockReturnValue({ single })
    const eq = vi.fn().mockReturnValue({ select })
    const update = vi.fn().mockReturnValue({ eq })
    const from = vi.fn().mockReturnValue({ update })
    return { repo: new SupabaseProfileRepository({ from } as unknown as SupabaseClient), update, eq }
  }

  it('enableTrainerMode only sets is_trainer on the current user', async () => {
    const { repo, update, eq } = setupUpdate({ data: { ...row, is_trainer: true }, error: null })
    const result = await repo.enableTrainerMode()
    expect(update).toHaveBeenCalledWith({ is_trainer: true })
    expect(eq).toHaveBeenCalledWith('id', 'test-user')
    expect(result.isTrainer).toBe(true)
  })

  it('updateProfile only sends full_name', async () => {
    const { repo, update } = setupUpdate({ data: { ...row, full_name: 'New' }, error: null })
    const result = await repo.updateProfile({ fullName: 'New' })
    expect(update).toHaveBeenCalledWith({ full_name: 'New' })
    expect(result.fullName).toBe('New')
  })

  it('throws when the update fails', async () => {
    const { repo } = setupUpdate({ data: null, error: { message: 'denied' } })
    await expect(repo.enableTrainerMode()).rejects.toThrow('Failed to enable trainer mode: denied')
  })
})
