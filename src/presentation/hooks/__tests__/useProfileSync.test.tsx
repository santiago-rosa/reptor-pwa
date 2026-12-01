import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useProfileSync } from '../useProfileSync'
import { useAuthStore } from '../../stores/authStore'
import { useProfileStore } from '../../stores/profileStore'

describe('useProfileSync', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    useAuthStore.setState({ user: null })
  })

  it('fetches the profile for the signed-in user', () => {
    const fetchProfile = vi.fn().mockResolvedValue(undefined)
    vi.spyOn(useProfileStore, 'getState').mockReturnValue({ ...useProfileStore.getState(), fetchProfile })
    useAuthStore.setState({ user: { id: 'u-1' } })

    renderHook(() => useProfileSync())

    expect(fetchProfile).toHaveBeenCalledWith('u-1')
  })

  it('does nothing when signed out', () => {
    const fetchProfile = vi.fn()
    vi.spyOn(useProfileStore, 'getState').mockReturnValue({ ...useProfileStore.getState(), fetchProfile })

    renderHook(() => useProfileSync())

    expect(fetchProfile).not.toHaveBeenCalled()
  })
})
