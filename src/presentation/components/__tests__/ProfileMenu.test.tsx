import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { BottomNav } from '../BottomNav'
import { useAuthStore } from '../../stores/authStore'
import { useProfileStore } from '../../stores/profileStore'
import { useTrainerConnectionsStore } from '../../stores/trainerConnectionsStore'
import { useAdminStore } from '../../stores/adminStore'
import type { UserProfile } from '@/domain/entities/UserProfile'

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

describe('BottomNav profile menu', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({ user: { id: 'u-1', email: 'me@example.com' }, loading: false })
    useProfileStore.setState({ profile: athlete, hasFetched: true, error: null })
    useTrainerConnectionsStore.setState({
      trainers: [],
      pendingInvites: [],
      fetchConnections: vi.fn().mockResolvedValue(undefined),
    })
  })

  it('hides the Profile tab when signed out', () => {
    useAuthStore.setState({ user: null })
    renderNav()
    expect(screen.queryByRole('button', { name: /profile/i })).not.toBeInTheDocument()
  })

  describe('admin mode entry (P33.1)', () => {
    it('shows "Open admin mode" to an admin and goes to /admin', () => {
      useAdminStore.setState({ isAdmin: true })
      renderNav()
      fireEvent.click(screen.getByRole('button', { name: /profile/i }))
      fireEvent.click(screen.getByRole('button', { name: 'Open admin mode' }))
      expect(mockNavigate).toHaveBeenCalledWith('/admin')
    })

    it('hides it from everyone else', () => {
      renderNav()
      fireEvent.click(screen.getByRole('button', { name: /profile/i }))
      expect(screen.queryByRole('button', { name: 'Open admin mode' })).not.toBeInTheDocument()
    })

    it('asks the database only once the menu opens', () => {
      const checkAccess = vi.fn().mockResolvedValue(false)
      const real = useAdminStore.getState().checkAccess
      useAdminStore.setState({ isAdmin: null, checkAccess })
      renderNav()
      expect(checkAccess).not.toHaveBeenCalled()
      fireEvent.click(screen.getByRole('button', { name: /profile/i }))
      expect(checkAccess).toHaveBeenCalledTimes(1)
      useAdminStore.setState({ checkAccess: real })
    })
  })

  it('opens the menu with the user name and email', () => {
    renderNav()
    fireEvent.click(screen.getByRole('button', { name: /profile/i }))
    const dialog = screen.getByRole('dialog', { name: /profile menu/i })
    expect(dialog).toHaveTextContent('Sam')
    expect(dialog).toHaveTextContent('me@example.com')
  })

  it('lets an athlete become a trainer and lands in Trainer Mode', async () => {
    const enableTrainerMode = vi.fn().mockResolvedValue({ ...athlete, isTrainer: true })
    useProfileStore.setState({ enableTrainerMode })
    renderNav()

    fireEvent.click(screen.getByRole('button', { name: /profile/i }))
    fireEvent.click(screen.getByRole('button', { name: /become a trainer/i }))

    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/trainer/clients'))
    expect(enableTrainerMode).toHaveBeenCalledTimes(1)
  })

  it('shows an error and stays put when enabling fails', async () => {
    useProfileStore.setState({ enableTrainerMode: vi.fn().mockRejectedValue(new Error('Network down')) })
    renderNav()

    fireEvent.click(screen.getByRole('button', { name: /profile/i }))
    fireEvent.click(screen.getByRole('button', { name: /become a trainer/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Network down')
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('disables Become a Trainer until the profile is loaded', () => {
    useProfileStore.setState({ profile: null })
    renderNav()
    fireEvent.click(screen.getByRole('button', { name: /profile/i }))
    expect(screen.getByRole('button', { name: /loading profile/i })).toBeDisabled()
  })

  it('offers Switch to Trainer Mode for trainers', () => {
    useProfileStore.setState({ profile: { ...athlete, isTrainer: true } })
    renderNav()
    fireEvent.click(screen.getByRole('button', { name: /profile/i }))
    expect(screen.queryByRole('button', { name: /become a trainer/i })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /switch to trainer mode/i }))
    expect(mockNavigate).toHaveBeenCalledWith('/trainer/clients')
  })

  it('signs out from the menu', async () => {
    const signOut = vi.fn().mockResolvedValue(undefined)
    useAuthStore.setState({ signOut })
    renderNav()
    fireEvent.click(screen.getByRole('button', { name: /profile/i }))
    fireEvent.click(screen.getByRole('button', { name: /sign out/i }))
    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1))
    expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true })
  })
})
