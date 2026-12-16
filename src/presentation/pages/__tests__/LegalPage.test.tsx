import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { LegalPage } from '../LegalPage'
import { useLanguageStore } from '../../i18n/languageStore'
import { useAuthStore } from '../../stores/authStore'

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/privacy" element={<LegalPage />} />
        <Route path="/terms" element={<LegalPage focus="terms" />} />
      </Routes>
    </MemoryRouter>
  )

describe('LegalPage (P34.2)', () => {
  beforeEach(() => {
    useLanguageStore.setState({ chosen: 'en' })
    useAuthStore.setState({ user: null })
    Element.prototype.scrollIntoView = vi.fn()
  })
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('shows privacy, terms and contact signed out', () => {
    renderAt('/privacy')
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy and terms' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Privacy' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Terms of use' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'What we store' })).toBeInTheDocument()
    expect(screen.getByText(/delete your whole account/)).toBeInTheDocument()
  })

  it('reads in Spanish', () => {
    useLanguageStore.setState({ chosen: 'es' })
    renderAt('/privacy')
    expect(screen.getByRole('heading', { level: 1, name: 'Privacidad y términos' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Términos de uso' })).toBeInTheDocument()
  })

  it('links to WhatsApp support when a number is configured', () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '+54 9 11 2345 6789')
    renderAt('/privacy')
    expect(screen.getByRole('link', { name: 'Message Reptor on WhatsApp' })).toHaveAttribute(
      'href',
      'https://wa.me/5491123456789?text=Hi%20Reptor!%20'
    )
  })

  it('shows a fallback line when no number is configured', () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '')
    renderAt('/privacy')
    expect(screen.queryByRole('link', { name: /WhatsApp/ })).not.toBeInTheDocument()
    expect(screen.getByText('Reach us through the account that shared Reptor with you.')).toBeInTheDocument()
  })

  it('opens /terms scrolled to the terms', () => {
    renderAt('/terms')
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: 'Terms of use' })).toBeInTheDocument()
  })
})
