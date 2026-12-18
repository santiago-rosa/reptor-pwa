import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { BottomNav } from '../../components/BottomNav'
import { ProfilePage } from '../ProfilePage'
import { useAuthStore } from '../../stores/authStore'
import { useProfileStore } from '../../stores/profileStore'
import { useTrainerConnectionsStore } from '../../stores/trainerConnectionsStore'
import { useAdminStore } from '../../stores/adminStore'
import type { UserProfile } from '@/domain/entities/UserProfile'
import { APP_VERSION } from '../../utils/appVersion'

const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return { ...actual, useNavigate: () => mockNavigate }
})

const athlete: UserProfile = { id: 'u-1', email: 'me@example.com', fullName: 'Sam', isTrainer: false }

const renderNav = () =>
  render(
    <MemoryRouter initialEntries={['/routines']}>
      <BottomNav />
    </MemoryRouter>
  )

/** The page as reached from another screen (`from`), or opened directly when `from` is null */
const renderPage = (from: string | null = '/history') =>
  render(
    <MemoryRouter initialEntries={from ? [from, '/profile'] : ['/profile']} initialIndex={from ? 1 : 0}>
      <Routes>
        <Route path="/profile" element={<ProfilePage />} />
      </Routes>
    </MemoryRouter>
  )

beforeEach(() => {
  vi.clearAllMocks()
  useAuthStore.setState({ user: { id: 'u-1', email: 'me@example.com' }, loading: false })
  useProfileStore.setState({ profile: athlete, hasFetched: true, error: null, coachAccess: 'none', fetchCoachAccess: vi.fn().mockResolvedValue(undefined) })
  useTrainerConnectionsStore.setState({
    trainers: [],
    pendingInvites: [],
    fetchConnections: vi.fn().mockResolvedValue(undefined),
  })
})

describe('Profile tab (P31.1)', () => {
  it('links to the Profile page', () => {
    renderNav()
    expect(screen.getByRole('link', { name: /profile/i })).toHaveAttribute('href', '/profile')
  })

  it('is hidden when signed out', () => {
    useAuthStore.setState({ user: null })
    renderNav()
    expect(screen.queryByRole('link', { name: /profile/i })).not.toBeInTheDocument()
  })
})

describe('Profile page (P31.1)', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('shows the user name and email as a page', () => {
    renderPage()
    expect(screen.getByRole('heading', { name: 'Profile' })).toBeInTheDocument()
    expect(screen.getByText('Sam')).toBeInTheDocument()
    expect(screen.getByText('me@example.com')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('opens WhatsApp for help, prefilled with the account and the app version (P34.3)', () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '+54 9 11 2345 6789')
    renderPage()
    expect(screen.getByRole('heading', { name: 'Help & feedback' })).toBeInTheDocument()
    const help = screen.getByRole('link', { name: 'Message us on WhatsApp' })
    expect(help).toHaveAttribute(
      'href',
      `https://wa.me/5491123456789?text=${encodeURIComponent(`Hi Reptor! (me@example.com)\nReptor ${APP_VERSION}\n\n`)}`
    )
    expect(help).toHaveAttribute('target', '_blank')
  })

  it('shows the app version at the bottom, so users can tell support which build they have', () => {
    renderPage()
    expect(screen.getByTestId('app-version')).toHaveTextContent(`Version ${APP_VERSION}`)
  })

  it('hides the WhatsApp button when no support number is set, keeping the privacy link (P34.3)', () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '')
    renderPage()
    expect(screen.queryByRole('link', { name: 'Message us on WhatsApp' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Privacy & terms' })).toBeInTheDocument()
  })

  it('says Reptor is a free beta (P34.3)', () => {
    renderPage()
    expect(screen.getByText('Beta')).toBeInTheDocument()
    expect(screen.getByText(/Free during the beta/)).toBeInTheDocument()
  })

  it('links to the privacy and terms page (P34.2)', () => {
    renderPage()
    expect(screen.getByRole('link', { name: 'Privacy & terms' })).toHaveAttribute('href', '/privacy')
  })

  it('goes back to where the user was, or home when opened directly', () => {
    const { unmount } = renderPage('/history')
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(mockNavigate).toHaveBeenCalledWith(-1)
    unmount()
    renderPage(null)
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(mockNavigate).toHaveBeenLastCalledWith('/routines')
  })

  it('lets an athlete request coach access instead of switching it on (P35.1)', async () => {
    const requestCoachAccess = vi.fn().mockImplementation(async () => {
      useProfileStore.setState({ coachAccess: 'pending' })
      return 'pending'
    })
    useProfileStore.setState({ requestCoachAccess })
    renderPage()
    expect(useProfileStore.getState().fetchCoachAccess).toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: /become a trainer/i })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Request coach access' }))
    expect(await screen.findByText('Request sent')).toBeInTheDocument()
    expect(requestCoachAccess).toHaveBeenCalledTimes(1)
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('a pending request offers WhatsApp with the account prefilled', () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '+54 9 11 5555 0000')
    useProfileStore.setState({ coachAccess: 'pending' })
    renderPage()
    expect(screen.queryByRole('button', { name: 'Request coach access' })).not.toBeInTheDocument()
    const link = screen.getByRole('link', { name: 'Tell us about you on WhatsApp' })
    expect(decodeURIComponent(link.getAttribute('href') ?? '')).toContain("I'd like coach access. (me@example.com)")
  })

  it('a declined athlete can ask again', async () => {
    const requestCoachAccess = vi.fn().mockResolvedValue('pending')
    useProfileStore.setState({ coachAccess: 'declined', requestCoachAccess })
    renderPage()
    expect(screen.getByText("Your request wasn't approved")).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Ask again' }))
    await waitFor(() => expect(requestCoachAccess).toHaveBeenCalledTimes(1))
  })

  it('a revoked coach is told so and offered WhatsApp, not another request (P33.5)', () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '+54 9 11 5555 0000')
    useProfileStore.setState({ coachAccess: 'revoked' })
    renderPage()
    expect(screen.getByText('Trainer Mode is off')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Tell us about you on WhatsApp' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /request coach access|ask again/i })).not.toBeInTheDocument()
  })

  it('shows an error when the request fails', async () => {
    useProfileStore.setState({ requestCoachAccess: vi.fn().mockRejectedValue(new Error('Failed to request coach access: TypeError: Failed to fetch')) })
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Request coach access' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/offline/i)
  })

  it('disables the request until the profile is loaded', () => {
    useProfileStore.setState({ profile: null })
    renderPage()
    expect(screen.getByRole('button', { name: /loading profile/i })).toBeDisabled()
  })

  it('offers Switch to Trainer Mode for trainers', () => {
    useProfileStore.setState({ profile: { ...athlete, isTrainer: true } })
    renderPage()
    expect(screen.queryByRole('button', { name: 'Request coach access' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /switch to trainer mode/i }))
    expect(mockNavigate).toHaveBeenCalledWith('/trainer/clients')
  })

  it('keeps the language switch', () => {
    renderPage()
    expect(screen.getByText('Language')).toBeInTheDocument()
  })

  it('signs out', async () => {
    const signOut = vi.fn().mockResolvedValue(undefined)
    useAuthStore.setState({ signOut })
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /sign out/i }))
    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1))
    expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true })
  })

  describe('admin mode entry (P33.1)', () => {
    it('shows "Open admin mode" to an admin and goes to /admin', () => {
      useAdminStore.setState({ isAdmin: true })
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: 'Open admin mode' }))
      expect(mockNavigate).toHaveBeenCalledWith('/admin')
    })

    it('hides it from everyone else', () => {
      renderPage()
      expect(screen.queryByRole('button', { name: 'Open admin mode' })).not.toBeInTheDocument()
    })

    it('asks the database when the profile opens, not before', () => {
      const checkAccess = vi.fn().mockResolvedValue(false)
      const real = useAdminStore.getState().checkAccess
      useAdminStore.setState({ isAdmin: null, checkAccess })
      renderNav()
      expect(checkAccess).not.toHaveBeenCalled()
      renderPage()
      expect(checkAccess).toHaveBeenCalledTimes(1)
      useAdminStore.setState({ checkAccess: real })
    })
  })
})
