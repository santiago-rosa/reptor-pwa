import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { JoinGymPage } from '../JoinGymPage'
import { useOrganizationStore } from '../../stores/organizationStore'
import { useProfileStore } from '../../stores/profileStore'
import { useAuthStore } from '../../stores/authStore'
import type { OrganizationInviteLookup } from '@/domain/entities/Organization'

const offer = (over: Partial<OrganizationInviteLookup> = {}): OrganizationInviteLookup => ({
  orgId: 'o1', orgName: 'Iron Gym', role: 'member', usable: true, myRole: null, coachAccessRevoked: false, ...over,
})

const renderAt = (code = 'ABC123') =>
  render(
    <MemoryRouter initialEntries={[`/gym/join/${code}`]}>
      <Routes>
        <Route path="/gym/join/:code" element={<JoinGymPage />} />
        <Route path="/profile" element={<div>Profile page</div>} />
        <Route path="/routines" element={<div>Routines page</div>} />
      </Routes>
    </MemoryRouter>
  )

beforeEach(() => {
  useAuthStore.setState({ user: { id: 'u1', email: 'me@x.test' } })
  useProfileStore.setState({ profile: { id: 'u1', email: 'me@x.test', fullName: null, isTrainer: false }, fetchProfile: vi.fn().mockResolvedValue(undefined) })
})
afterEach(() => vi.unstubAllEnvs())

describe('joining a gym with a link (P36.2)', () => {
  it('a member link says what joining means, and joins', async () => {
    const join = vi.fn().mockResolvedValue('member')
    useOrganizationStore.setState({ lookupInvite: vi.fn().mockResolvedValue(offer()), join })
    renderAt()
    expect(await screen.findByRole('heading', { name: 'Join Iron Gym as a member' })).toBeInTheDocument()
    expect(screen.getByText(/coaches will be able to see, edit and comment on your training/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Join' }))
    expect(await screen.findByRole('heading', { name: 'Welcome to Iron Gym' })).toBeInTheDocument()
    expect(join).toHaveBeenCalledWith('ABC123')
    expect(useProfileStore.getState().fetchProfile).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getByText('Profile page')).toBeInTheDocument()
  })

  it('a coach link mentions Trainer Mode, and reloads the profile so it shows up', async () => {
    useOrganizationStore.setState({ lookupInvite: vi.fn().mockResolvedValue(offer({ role: 'coach' })), join: vi.fn().mockResolvedValue('coach') })
    renderAt()
    expect(await screen.findByRole('heading', { name: 'Join Iron Gym as a coach' })).toBeInTheDocument()
    expect(screen.getByText(/Trainer Mode turns on/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Join' }))
    expect(await screen.findByText('You can now coach in this gym. Trainer Mode is on.')).toBeInTheDocument()
    expect(useProfileStore.getState().fetchProfile).toHaveBeenCalledWith('u1', true)
  })

  it('explains an unknown, replaced or expired link', async () => {
    useOrganizationStore.setState({ lookupInvite: vi.fn().mockResolvedValue(offer({ usable: false })) })
    const { unmount } = renderAt()
    expect(await screen.findByRole('heading', { name: "This gym link doesn't work anymore" })).toBeInTheDocument()
    unmount()
    useOrganizationStore.setState({ lookupInvite: vi.fn().mockResolvedValue(null) })
    renderAt()
    expect(await screen.findByRole('heading', { name: "This gym link doesn't work anymore" })).toBeInTheDocument()
  })

  it('someone already in the gym is told so, with their role', async () => {
    useOrganizationStore.setState({ lookupInvite: vi.fn().mockResolvedValue(offer({ myRole: 'coach' })) })
    renderAt()
    expect(await screen.findByRole('heading', { name: "You're already in Iron Gym" })).toBeInTheDocument()
    expect(screen.getByText("You're part of this gym as: Coach.")).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Join' })).not.toBeInTheDocument()
  })

  it('a revoked coach cannot use a coach link, and is offered WhatsApp', async () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '+54 9 11 5555 0000')
    useOrganizationStore.setState({ lookupInvite: vi.fn().mockResolvedValue(offer({ role: 'coach', coachAccessRevoked: true })) })
    renderAt()
    expect(await screen.findByRole('heading', { name: 'Coach access is off for this account' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Join' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Message us on WhatsApp' })).toBeInTheDocument()
  })

  it('shows a refused join and lets them try again; Not now goes home', async () => {
    useOrganizationStore.setState({
      lookupInvite: vi.fn().mockResolvedValue(offer()),
      join: vi.fn().mockRejectedValue(new Error('Failed to join the gym: This gym link is no longer valid')),
    })
    renderAt()
    fireEvent.click(await screen.findByRole('button', { name: 'Join' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Ask the gym for a new one')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Join' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }))
    expect(screen.getByText('Routines page')).toBeInTheDocument()
  })
})
