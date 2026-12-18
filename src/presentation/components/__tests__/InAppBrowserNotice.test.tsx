import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { GoogleSignInButton } from '../GoogleSignInButton'
import { useAuthStore } from '../../stores/authStore'
import { useLanguageStore } from '../../i18n/languageStore'

const INSTAGRAM_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 334.0.4.32.98'
const INSTAGRAM_ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-S911B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/125.0 Mobile Safari/537.36 Instagram 334.0.0.42.95 Android'
const realUa = navigator.userAgent
const setUa = (ua: string) => Object.defineProperty(window.navigator, 'userAgent', { value: ua, configurable: true })
const renderButton = () => render(<MemoryRouter><GoogleSignInButton label="Continue with Google" /></MemoryRouter>)

beforeEach(() => {
  localStorage.clear()
  useAuthStore.setState({ loading: false, signInWithGoogle: vi.fn() })
})
afterEach(() => {
  setUa(realUa)
  useLanguageStore.setState({ chosen: null })
})

describe('Google sign-in inside an app\'s browser (P38.1)', () => {
  it('in a real browser, shows the Google button as before', () => {
    renderButton()
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }))
    expect(useAuthStore.getState().signInWithGoogle).toHaveBeenCalled()
    expect(screen.queryByTestId('in-app-browser')).not.toBeInTheDocument()
  })

  it('inside Instagram on iPhone, offers Safari instead, for this page', () => {
    setUa(INSTAGRAM_IOS)
    renderButton()
    expect(screen.queryByRole('button', { name: 'Continue with Google' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Open Reptor in your browser' })).toBeInTheDocument()
    expect(screen.getByText(/Instagram doesn't allow signing in with Google/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open in Safari' })).toHaveAttribute('href', `x-safari-${window.location.origin}${window.location.pathname}`)
    expect(screen.getByText(/tap ••• \(top right\)/)).toBeInTheDocument()
  })

  it('keeps an invite link remembered before sign-in, so it survives the jump', () => {
    setUa(INSTAGRAM_ANDROID)
    localStorage.setItem('reptor:postLoginRedirect', JSON.stringify({ path: '/gym/join/MEMBER123456', at: Date.now() }))
    renderButton()
    const href = screen.getByRole('link', { name: 'Open in Chrome' }).getAttribute('href') ?? ''
    expect(href).toMatch(/^intent:\/\/[^/]+\/gym\/join\/MEMBER123456#Intent;scheme=https?;package=com\.android\.chrome;/)
  })

  it('copies the link, and says so', async () => {
    setUa(INSTAGRAM_IOS)
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    renderButton()
    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${window.location.origin}${window.location.pathname}`))
    expect(await screen.findByRole('status')).toHaveTextContent('Link copied. Paste it in Safari or Chrome.')
  })

  it('reads in Spanish', () => {
    setUa(INSTAGRAM_IOS)
    useLanguageStore.setState({ chosen: 'es' })
    renderButton()
    expect(screen.getByRole('heading', { name: 'Abre Reptor en tu navegador' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Abrir en Safari' })).toBeInTheDocument()
  })
})
