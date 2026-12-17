import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { GymManagePage } from '../GymManagePage'
import { useOrganizationStore } from '../../stores/organizationStore'
import type { OrganizationMembership, OrganizationPerson } from '@/domain/entities/Organization'

const owner: OrganizationMembership = { organization: { id: 'o1', name: 'Iron Gym', logoPath: null }, role: 'owner', joinedAt: '2026-12-16T10:00:00Z' }
const people: OrganizationPerson[] = [
  { userId: 'u0', email: 'me@x.test', fullName: 'Me', role: 'owner', joinedAt: '2026-12-16T10:00:00Z' },
  { userId: 'u1', email: 'leo@x.test', fullName: 'Leo', role: 'coach', joinedAt: '2026-12-17T10:00:00Z' },
  { userId: 'u2', email: 'ana@x.test', fullName: null, role: 'member', joinedAt: '2026-12-17T11:00:00Z' },
]
const memberLink = { id: 'i2', orgId: 'o1', role: 'member' as const, code: 'MEMBER123456', expiresAt: null }

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/gyms/o1']}>
      <Routes>
        <Route path="/gyms/:orgId" element={<GymManagePage />} />
      </Routes>
    </MemoryRouter>
  )

beforeEach(() => {
  useOrganizationStore.setState({
    memberships: [owner],
    management: { orgId: 'o1', invites: [memberLink], people },
    managementError: null,
    fetchManagement: vi.fn().mockResolvedValue(undefined),
    createInvite: vi.fn().mockResolvedValue(undefined),
    revokeInvite: vi.fn().mockResolvedValue(undefined),
    removePerson: vi.fn().mockResolvedValue(undefined),
  })
})

describe('the owner manages their gym (P36.2)', () => {
  it('loads the gym and shows its links and people', () => {
    renderPage()
    expect(useOrganizationStore.getState().fetchManagement).toHaveBeenCalledWith('o1')
    expect(screen.getByRole('heading', { name: 'Iron Gym' })).toBeInTheDocument()
    const member = screen.getByTestId('gym-invite-member')
    expect(member).toHaveTextContent(`${window.location.origin}/gym/join/MEMBER123456`)
    expect(within(screen.getByTestId('gym-invite-coach')).getByRole('button', { name: 'Create link' })).toBeInTheDocument()
    const rows = screen.getAllByTestId('gym-person')
    expect(rows).toHaveLength(3)
    expect(within(rows[0]!).queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument()
    expect(rows[2]).toHaveTextContent('ana@x.test')
  })

  it('creates a coach link', async () => {
    renderPage()
    fireEvent.click(within(screen.getByTestId('gym-invite-coach')).getByRole('button', { name: 'Create link' }))
    await waitFor(() => expect(useOrganizationStore.getState().createInvite).toHaveBeenCalledWith('o1', 'coach'))
  })

  it('copies the link, and draws its QR code on the device', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    renderPage()
    const card = screen.getByTestId('gym-invite-member')
    fireEvent.click(within(card).getByRole('button', { name: 'Copy link' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/gym/join/MEMBER123456`))
    expect(await within(card).findByRole('button', { name: 'Copied' })).toBeInTheDocument()
    fireEvent.click(within(card).getByRole('button', { name: 'QR code' }))
    const qr = await within(card).findByRole('img', { name: 'QR code of the Member link' })
    expect(qr.getAttribute('src')).toMatch(/^data:image\/svg\+xml/)
    expect(within(card).getByRole('link', { name: 'Download QR' })).toHaveAttribute('download', 'Iron Gym-Member-qr.svg')
  })

  it('replacing a link asks first, because the printed QR stops working; turning off is direct', async () => {
    renderPage()
    const card = screen.getByTestId('gym-invite-member')
    fireEvent.click(within(card).getByRole('button', { name: 'New link' }))
    expect(within(card).getByText(/its QR code stop working/)).toBeInTheDocument()
    expect(useOrganizationStore.getState().createInvite).not.toHaveBeenCalled()
    fireEvent.click(within(card).getAllByRole('button', { name: 'New link' })[1]!)
    await waitFor(() => expect(useOrganizationStore.getState().createInvite).toHaveBeenCalledWith('o1', 'member'))
    fireEvent.click(within(card).getByRole('button', { name: 'Turn off' }))
    await waitFor(() => expect(useOrganizationStore.getState().revokeInvite).toHaveBeenCalledWith('o1', 'i2'))
  })

  it('removes someone after confirming, and shows a refusal', async () => {
    renderPage()
    const leo = screen.getAllByTestId('gym-person')[1]!
    fireEvent.click(within(leo).getByRole('button', { name: 'Remove' }))
    expect(within(leo).getByText(/They could rejoin with a live link/)).toBeInTheDocument()
    fireEvent.click(within(leo).getByRole('button', { name: 'Yes, remove' }))
    await waitFor(() => expect(useOrganizationStore.getState().removePerson).toHaveBeenCalledWith('o1', 'u1'))

    useOrganizationStore.setState({ removePerson: vi.fn().mockRejectedValue(new Error('Failed: Only the gym owner can do this')) })
    const ana = screen.getAllByTestId('gym-person')[2]!
    fireEvent.click(within(ana).getByRole('button', { name: 'Remove' }))
    fireEvent.click(within(ana).getByRole('button', { name: 'Yes, remove' }))
    expect(await within(ana).findByRole('alert')).toHaveTextContent('Only the gym owner can do this')
  })

  it('is only for the owner', () => {
    useOrganizationStore.setState({ memberships: [{ ...owner, role: 'coach' }] })
    renderPage()
    expect(screen.getByText('Only the gym owner can manage it.')).toBeInTheDocument()
    expect(useOrganizationStore.getState().fetchManagement).not.toHaveBeenCalled()
  })
})
