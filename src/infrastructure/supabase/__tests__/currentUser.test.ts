import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getCurrentUserId, creatorDisplayName } from '../currentUser'

const clientWithAuth = (auth: Record<string, unknown>) => ({ auth }) as unknown as SupabaseClient

describe('getCurrentUserId', () => {
  it('returns test-user for clients without auth (unit-test mocks)', async () => {
    await expect(getCurrentUserId({} as SupabaseClient)).resolves.toBe('test-user')
  })

  it('prefers getUser()', async () => {
    const getSession = vi.fn()
    const client = clientWithAuth({
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u-1' } } }),
      getSession,
    })
    await expect(getCurrentUserId(client)).resolves.toBe('u-1')
    expect(getSession).not.toHaveBeenCalled()
  })

  it('falls back to the cached session when getUser fails (offline)', async () => {
    const client = clientWithAuth({
      getUser: vi.fn().mockRejectedValue(new Error('Failed to fetch')),
      getSession: vi.fn().mockResolvedValue({ data: { session: { user: { id: 'u-2' } } } }),
    })
    await expect(getCurrentUserId(client)).resolves.toBe('u-2')
  })

  it('throws when signed out', async () => {
    const client = clientWithAuth({
      getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
    })
    await expect(getCurrentUserId(client)).rejects.toThrow('User not authenticated')
  })
})

describe('creatorDisplayName', () => {
  it('prefers full name, then email, else undefined', () => {
    expect(creatorDisplayName({ full_name: 'Coach Alex', email: 'a@x.com' })).toBe('Coach Alex')
    expect(creatorDisplayName({ full_name: null, email: 'a@x.com' })).toBe('a@x.com')
    expect(creatorDisplayName({ full_name: '', email: null })).toBeUndefined()
    expect(creatorDisplayName(null)).toBeUndefined()
    expect(creatorDisplayName(undefined)).toBeUndefined()
  })
})
