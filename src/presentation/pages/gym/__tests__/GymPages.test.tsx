import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Navigate, Route, Routes } from 'react-router-dom'
import { RequireGymStaff } from '../../../components/RequireGymStaff'
import { GymLayout } from '../../../layouts/GymLayout'
import { GymPeoplePage } from '../GymPeoplePage'
import { GymInvitePage } from '../GymInvitePage'
import { GymOverviewPage } from '../GymOverviewPage'
import { useOrganizationStore } from '../../../stores/organizationStore'
import { useProfileStore } from '../../../stores/profileStore'
import { useGymDashboardStore } from '../../../stores/gymDashboardStore'
import type { OrganizationMembership, OrganizationPerson, OrgRole } from '@/domain/entities/Organization'

const membership = (role: OrgRole): OrganizationMembership => ({
  organization: { id: 'o1', name: 'Iron Gym', logoPath: null }, role, joinedAt: '2026-12-16T10:00:00Z',
})
const people: OrganizationPerson[] = [
  { userId: 'u0', email: 'owner@x.test', fullName: 'Olga Owner', role: 'owner', joinedAt: '2026-12-16T10:00:00Z' },
  { userId: 'u1', email: 'leo@x.test', fullName: 'Leo', role: 'coach', joinedAt: '2026-12-17T10:00:00Z' },
  { userId: 'u2', email: 'ana@x.test', fullName: 'Ana Member', role: 'member', joinedAt: '2026-12-17T11:00:00Z' },
  { userId: 'u3', email: 'bruno@x.test', fullName: null, role: 'member', joinedAt: '2026-12-17T12:00:00Z' },
]
const memberLink = { id: 'i2', orgId: 'o1', role: 'member' as const, code: 'MEMBER123456', expiresAt: null }

const renderGym = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/gyms/:orgId" element={<RequireGymStaff />}>
          <Route element={<GymLayout />}>
            <Route index element={<Navigate to="members" replace />} />
            <Route path="overview" element={<GymOverviewPage />} />
            <Route path="members" element={<GymPeoplePage show="members" />} />
            <Route path="coaches" element={<GymPeoplePage show="coaches" />} />
            <Route path="invite" element={<GymInvitePage />} />
          </Route>
        </Route>
        <Route path="/routines" element={<p>Athlete home</p>} />
      </Routes>
    </MemoryRouter>
  )

const as = (role: OrgRole) =>
  useOrganizationStore.setState({
    memberships: [membership(role)],
    management: { orgId: 'o1', invites: role === 'owner' ? [memberLink] : [], people },
    managementError: null,
    fetchManagement: vi.fn().mockResolvedValue(undefined),
    createInvite: vi.fn().mockResolvedValue(undefined),
    revokeInvite: vi.fn().mockResolvedValue(undefined),
    removePerson: vi.fn().mockResolvedValue(undefined),
  })

beforeEach(() => {
  useGymDashboardStore.setState({ fetch: vi.fn().mockResolvedValue(undefined), fetchLog: vi.fn().mockResolvedValue(undefined) })
  useProfileStore.setState({ profile: { id: 'u0', email: 'owner@x.test', fullName: 'Olga Owner', isTrainer: false } })
})

describe('gym environment access (P36.3)', () => {
  it('lets the owner and coaches in, loads the gym\'s people, and opens on Members', () => {
    as('coach')
    renderGym('/gyms/o1')
    expect(useOrganizationStore.getState().fetchManagement).toHaveBeenCalledWith('o1')
    expect(screen.getByRole('heading', { name: 'Members' })).toBeInTheDocument()
    const sidebar = screen.getByTestId('gym-sidebar')
    expect(within(sidebar).getByText('Iron Gym', { selector: 'p' })).toBeInTheDocument()
    expect(within(within(sidebar).getByRole('navigation', { name: 'Mode' })).getByRole('button', { name: 'Mode: Iron Gym. Change mode' })).toBeInTheDocument()
  })

  it('sends a member, or someone not in the gym, back to the app', () => {
    as('member')
    const { unmount } = renderGym('/gyms/o1/members')
    expect(screen.getByText('Athlete home')).toBeInTheDocument()
    unmount()
    useOrganizationStore.setState({ memberships: [] })
    renderGym('/gyms/o1/members')
    expect(screen.getByText('Athlete home')).toBeInTheDocument()
  })

  it('waits for the user\'s gyms, and offers a retry when they could not load', () => {
    const fetch = vi.fn().mockResolvedValue(undefined)
    useOrganizationStore.setState({ memberships: null, error: null, fetch })
    const { unmount } = renderGym('/gyms/o1/members')
    expect(screen.getByLabelText('Loading')).toBeInTheDocument()
    expect(fetch).toHaveBeenCalled()
    unmount()
    useOrganizationStore.setState({ memberships: null, error: 'offline', fetch })
    renderGym('/gyms/o1/members')
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('the Invite section is the owner\'s alone', () => {
    as('coach')
    const { unmount } = renderGym('/gyms/o1/invite')
    expect(screen.queryByRole('link', { name: 'Invite' })).not.toBeInTheDocument()
    // A coach lands on the gym's home, the overview since P36.7a (Members before)
    expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument()
    unmount()
    as('owner')
    renderGym('/gyms/o1/members')
    expect(within(screen.getByTestId('gym-sidebar')).getByRole('link', { name: 'Invite' })).toHaveAttribute('href', '/gyms/o1/invite')
  })
})

describe('gym members and coaches (P36.3)', () => {
  it('lists members with a count and search; a coach cannot remove anyone', () => {
    as('coach')
    renderGym('/gyms/o1/members')
    expect(screen.getByText('2 members')).toBeInTheDocument()
    expect(screen.getAllByTestId('gym-person')).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search by name or email' }), { target: { value: 'BRUNO' } })
    expect(screen.getAllByTestId('gym-person')).toHaveLength(1)
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzz' } })
    expect(screen.getByText('Nobody matches your search')).toBeInTheDocument()
  })

  it('lists the staff on Coaches; the owner removes a coach after confirming, never themselves', async () => {
    as('owner')
    renderGym('/gyms/o1/coaches')
    const rows = screen.getAllByTestId('gym-person')
    expect(rows.map((r) => r.textContent)).toEqual([expect.stringContaining('Olga Owner'), expect.stringContaining('Leo')])
    expect(within(rows[0]!).queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument()
    fireEvent.click(within(rows[1]!).getByRole('button', { name: 'Remove' }))
    fireEvent.click(within(rows[1]!).getByRole('button', { name: 'Yes, remove' }))
    await waitFor(() => expect(useOrganizationStore.getState().removePerson).toHaveBeenCalledWith('o1', 'u1'))
  })

  it('says when there are no members yet', () => {
    as('owner')
    useOrganizationStore.setState({ management: { orgId: 'o1', invites: [], people: people.slice(0, 2) } })
    renderGym('/gyms/o1/members')
    expect(screen.getByText('No members yet. Share the member link or its QR code.')).toBeInTheDocument()
  })
})

describe('gym invite links, inside the gym (P36.2 → P36.3)', () => {
  it('shows both links; creates the coach link', async () => {
    as('owner')
    renderGym('/gyms/o1/invite')
    expect(screen.getByTestId('gym-invite-member')).toHaveTextContent(`${window.location.origin}/gym/join/MEMBER123456`)
    fireEvent.click(within(screen.getByTestId('gym-invite-coach')).getByRole('button', { name: 'Create link' }))
    await waitFor(() => expect(useOrganizationStore.getState().createInvite).toHaveBeenCalledWith('o1', 'coach'))
  })

  it('copies the link and draws its QR code on the device', async () => {
    as('owner')
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    renderGym('/gyms/o1/invite')
    const card = screen.getByTestId('gym-invite-member')
    fireEvent.click(within(card).getByRole('button', { name: 'Copy link' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/gym/join/MEMBER123456`))
    fireEvent.click(within(card).getByRole('button', { name: 'QR code' }))
    const qr = await within(card).findByRole('img', { name: 'QR code of the Member link' })
    expect(qr.getAttribute('src')).toMatch(/^data:image\/svg\+xml/)
    expect(within(card).getByRole('link', { name: 'Download QR' })).toHaveAttribute('download', 'Iron Gym-Member-qr.svg')
  })

  it('replacing asks first; turning off is direct', async () => {
    as('owner')
    renderGym('/gyms/o1/invite')
    const card = screen.getByTestId('gym-invite-member')
    fireEvent.click(within(card).getByRole('button', { name: 'New link' }))
    expect(within(card).getByText(/its QR code stop working/)).toBeInTheDocument()
    expect(useOrganizationStore.getState().createInvite).not.toHaveBeenCalled()
    fireEvent.click(within(card).getAllByRole('button', { name: 'New link' })[1]!)
    await waitFor(() => expect(useOrganizationStore.getState().createInvite).toHaveBeenCalledWith('o1', 'member'))
    fireEvent.click(within(card).getByRole('button', { name: 'Turn off' }))
    await waitFor(() => expect(useOrganizationStore.getState().revokeInvite).toHaveBeenCalledWith('o1', 'i2'))
  })
})
