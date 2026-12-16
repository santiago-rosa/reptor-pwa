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

  it('updateProfile only sends full_name', async () => {
    const { repo, update } = setupUpdate({ data: { ...row, full_name: 'New' }, error: null })
    const result = await repo.updateProfile({ fullName: 'New' })
    expect(update).toHaveBeenCalledWith({ full_name: 'New' })
    expect(result.fullName).toBe('New')
  })

  it('updateProfile writes the current user only', async () => {
    const { repo, eq } = setupUpdate({ data: row, error: null })
    await repo.updateProfile({ fullName: 'Me' })
    expect(eq).toHaveBeenCalledWith('id', 'test-user')
  })

  it('throws when the update fails', async () => {
    const { repo } = setupUpdate({ data: null, error: { message: 'denied' } })
    await expect(repo.updateProfile({ fullName: 'X' })).rejects.toThrow('Failed to update profile: denied')
  })
})

describe('SupabaseProfileRepository coach access (P35.1)', () => {
  const withRpc = (result: { data: unknown; error: { message: string } | null }) => {
    const rpc = vi.fn().mockResolvedValue(result)
    return { rpc, repo: new SupabaseProfileRepository({ rpc } as unknown as SupabaseClient) }
  }

  it('reads the caller\'s state through my_coach_access', async () => {
    const { rpc, repo } = withRpc({ data: 'pending', error: null })
    await expect(repo.getCoachAccess()).resolves.toBe('pending')
    expect(rpc).toHaveBeenCalledWith('my_coach_access')
  })

  it('asks through request_coach_access, never by writing is_trainer', async () => {
    const { rpc, repo } = withRpc({ data: 'pending', error: null })
    await expect(repo.requestCoachAccess()).resolves.toBe('pending')
    expect(rpc).toHaveBeenCalledWith('request_coach_access')
  })

  it('throws on an error or an unknown answer', async () => {
    await expect(withRpc({ data: null, error: { message: 'denied' } }).repo.requestCoachAccess()).rejects.toThrow(
      'Failed to request coach access: denied'
    )
    await expect(withRpc({ data: 'maybe', error: null }).repo.getCoachAccess()).rejects.toThrow('unexpected answer maybe')
  })
})
