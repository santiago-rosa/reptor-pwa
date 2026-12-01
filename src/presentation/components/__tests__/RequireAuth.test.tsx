import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { RequireAuth } from '../RequireAuth'
import { useAuthStore } from '../../stores/authStore'
import { useProfileStore } from '../../stores/profileStore'
import { peekPostLoginRedirect, rememberPostLoginRedirect } from '../../utils/postLoginRedirect'

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<div>Login Page</div>} />
        <Route element={<RequireAuth />}>
          <Route path="/routines" element={<div>Routines Page</div>} />
          <Route path="/join/:code" element={<div>Join Page</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  )

describe('RequireAuth post-login redirect', () => {
  beforeEach(() => {
    localStorage.clear()
    useAuthStore.setState({ user: null, loading: false, _hasHydrated: true, loadSession: vi.fn() })
    useProfileStore.setState({ fetchProfile: vi.fn().mockResolvedValue(undefined) })
  })

  it('remembers a join link opened while signed out', () => {
    renderAt('/join/ABC123')
    expect(screen.getByText('Login Page')).toBeInTheDocument()
    expect(peekPostLoginRedirect()).toBe('/join/ABC123')
  })

  it('does not remember ordinary pages', () => {
    renderAt('/routines')
    expect(peekPostLoginRedirect()).toBeNull()
  })

  it('sends the user back to the join link after login, then forgets it', () => {
    rememberPostLoginRedirect('/join/ABC123')
    useAuthStore.setState({ user: { id: 'u-1' } })
    renderAt('/routines')
    expect(screen.getByText('Join Page')).toBeInTheDocument()
    expect(peekPostLoginRedirect()).toBeNull()
  })
})
