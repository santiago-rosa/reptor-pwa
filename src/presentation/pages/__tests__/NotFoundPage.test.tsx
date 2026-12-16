import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AppRoutes } from '@/App'
import { useAuthStore } from '../../stores/authStore'
import { useLanguageStore } from '../../i18n/languageStore'

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>
  )

describe('Unknown URLs (P34.4)', () => {
  beforeEach(() => {
    useLanguageStore.setState({ chosen: 'en' })
  })

  it('show the not-found page when signed out', () => {
    useAuthStore.setState({ user: null })
    renderAt('/this/does/not/exist')
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to Reptor' })).toHaveAttribute('href', '/')
  })

  it('show the not-found page when signed in', () => {
    useAuthStore.setState({ user: { id: 'u-1', email: 'me@example.com' } })
    renderAt('/nope')
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })

  it('leave public pages alone', () => {
    useAuthStore.setState({ user: null })
    renderAt('/privacy')
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy and terms' })).toBeInTheDocument()
  })
})
