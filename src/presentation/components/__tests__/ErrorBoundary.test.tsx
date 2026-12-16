import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ErrorBoundary } from '../ErrorBoundary'
import { useLanguageStore } from '../../i18n/languageStore'

const Boom = ({ explode }: { explode: boolean }) => {
  if (explode) throw new Error('kaboom')
  return <p>All good</p>
}

describe('ErrorBoundary (P34.4)', () => {
  beforeEach(() => {
    useLanguageStore.setState({ chosen: 'en' })
    // React logs caught render errors; keep the test output clean
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  it('shows the crash screen instead of a blank page', () => {
    render(
      <ErrorBoundary resetKey="/a">
        <Boom explode />
      </ErrorBoundary>
    )
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
    expect(screen.getByText(/saved on this device/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Go to home' })).toBeInTheDocument()
  })

  it('is in Spanish for Spanish users', () => {
    useLanguageStore.setState({ chosen: 'es' })
    render(
      <ErrorBoundary resetKey="/a">
        <Boom explode />
      </ErrorBoundary>
    )
    expect(screen.getByRole('heading', { name: 'Algo salió mal' })).toBeInTheDocument()
  })

  it('offers a WhatsApp report carrying the error, when support is configured', () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '+5491123456789')
    render(
      <ErrorBoundary resetKey="/a">
        <Boom explode />
      </ErrorBoundary>
    )
    const report = screen.getByRole('link', { name: 'Tell us what happened' })
    expect(decodeURIComponent(report.getAttribute('href')!)).toContain('Error: kaboom')
  })

  it('recovers when the user navigates to another page', () => {
    const { rerender } = render(
      <ErrorBoundary resetKey="/a">
        <Boom explode />
      </ErrorBoundary>
    )
    expect(screen.getByRole('alert')).toBeInTheDocument()
    rerender(
      <ErrorBoundary resetKey="/b">
        <Boom explode={false} />
      </ErrorBoundary>
    )
    expect(screen.getByText('All good')).toBeInTheDocument()
  })
})
