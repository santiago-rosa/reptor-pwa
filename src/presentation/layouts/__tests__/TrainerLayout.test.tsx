import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { TrainerLayout } from '../TrainerLayout'
import { useAuthStore } from '../../stores/authStore'
import { useProfileStore } from '../../stores/profileStore'
import { useTrainerClientsStore } from '../../stores/trainerClientsStore'

const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return { ...actual, useNavigate: () => mockNavigate }
})

const renderLayout = () =>
  render(
    <MemoryRouter initialEntries={['/trainer/clients']}>
      <Routes>
        <Route element={<TrainerLayout />}>
          <Route path="/trainer/clients" element={<div>Clients Content</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  )

describe('TrainerLayout', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({ user: { id: 'u-1', email: 'coach@example.com' }, loading: false })
    useProfileStore.setState({
      profile: { id: 'u-1', email: 'coach@example.com', fullName: 'Coach Alex', isTrainer: true },
    })

    useTrainerClientsStore.setState({ pendingReviews: [] })
  })

  it('counts workouts awaiting feedback on Clients, in the sidebar and the mobile nav (P30.2)', () => {
    const item = (sessionId: string) => ({ sessionId, clientId: 'c-1', title: null, startedAt: new Date().toISOString() })
    useTrainerClientsStore.setState({ pendingReviews: [item('s-1'), item('s-2'), item('s-3')] })
    renderLayout()
    const sidebar = screen.getByTestId('trainer-sidebar')
    expect(within(sidebar).getByLabelText('3 workouts need your feedback')).toHaveTextContent('3')
    const mobile = screen.getByRole('navigation', { name: 'Trainer mobile navigation' })
    expect(within(mobile).getByLabelText('3 workouts need your feedback')).toHaveTextContent('3')
  })

  it('keeps the title bars free of the Beta tag (2026-12-17; it lives in Profile and sign-in)', () => {
    renderLayout()
    expect(screen.queryByText('Beta')).not.toBeInTheDocument()
    // The mark links to the coach home (P34.5)
    for (const brand of screen.getAllByRole('link', { name: /Reptor/ })) expect(brand).toHaveAttribute('href', '/trainer/clients')
  })

  it('shows no count when nothing is waiting', () => {
    useTrainerClientsStore.setState({ pendingReviews: [] })
    renderLayout()
    expect(screen.queryByLabelText(/need(s)? your feedback/)).not.toBeInTheDocument()
  })

  it('renders the page inside a wide workspace, not the max-w-md mobile column', () => {
    renderLayout()
    const main = screen.getByRole('main')
    expect(main).toHaveTextContent('Clients Content')
    expect(main.className).toContain('max-w-6xl')
    expect(main.className).not.toContain('max-w-md')
  })

  it('has a desktop sidebar with trainer nav, the mode switch and the user', () => {
    renderLayout()
    const sidebar = screen.getByTestId('trainer-sidebar')
    expect(sidebar.className).toContain('md:flex')
    expect(within(sidebar).getByRole('link', { name: /clients/i })).toHaveAttribute('href', '/trainer/clients')
    expect(within(sidebar).getByRole('link', { name: /templates/i })).toHaveAttribute('href', '/trainer/templates')
    expect(within(within(sidebar).getByRole('navigation', { name: 'Mode' })).getByRole('button', { name: 'Mode: Trainer. Change mode' })).toHaveAttribute('aria-expanded', 'false')
    expect(sidebar).toHaveTextContent('Coach Alex')
  })

  it('has a mobile bottom nav with Clients, Templates and Payments; the mode switch is in the header (P31.2)', () => {
    renderLayout()
    const mobileNav = screen.getByRole('navigation', { name: /trainer mobile navigation/i })
    expect(mobileNav.className).toContain('md:hidden')
    const links = within(mobileNav).getAllByRole('link').map((l) => l.getAttribute('href'))
    expect(links).toEqual(['/trainer/clients', '/trainer/templates', '/trainer/payments'])
    expect(screen.getAllByRole('navigation', { name: 'Mode' })).toHaveLength(2)
  })

  it('switches to athlete mode from the dropdown, back to the last athlete page (P31.2)', () => {
    sessionStorage.setItem('reptor:last-athlete-path', '/history')
    renderLayout()
    const [switcher] = screen.getAllByRole('navigation', { name: 'Mode' })
    fireEvent.click(within(switcher!).getByRole('button', { name: 'Mode: Trainer. Change mode' }))
    fireEvent.click(within(switcher!).getByRole('button', { name: 'Athlete' }))
    expect(mockNavigate).toHaveBeenCalledWith('/history')
    fireEvent.click(within(switcher!).getByRole('button', { name: 'Mode: Trainer. Change mode' }))
    fireEvent.click(within(switcher!).getByRole('button', { name: 'Trainer' }))
    expect(mockNavigate).toHaveBeenCalledTimes(1)
    sessionStorage.clear()
  })

  it('opens the Profile page from the sidebar account and the mobile avatar (P31.1)', () => {
    renderLayout()
    expect(within(screen.getByTestId('trainer-sidebar')).getByRole('link', { name: 'Open your profile' })).toHaveAttribute('href', '/profile')
    const links = screen.getAllByRole('link', { name: 'Open your profile' })
    expect(links).toHaveLength(2)
    expect(links.every((l) => l.getAttribute('href') === '/profile')).toBe(true)
  })

  it('signs out from the sidebar', async () => {
    const signOut = vi.fn().mockResolvedValue(undefined)
    useAuthStore.setState({ signOut })
    renderLayout()
    fireEvent.click(within(screen.getByTestId('trainer-sidebar')).getByRole('button', { name: /sign out/i }))
    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1))
    expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true })
  })
})
