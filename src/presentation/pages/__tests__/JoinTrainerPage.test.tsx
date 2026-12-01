import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { JoinTrainerPage } from '../JoinTrainerPage'
import { useTrainerConnectionsStore } from '../../stores/trainerConnectionsStore'
import type { TrainerInviteLookup } from '@/domain/entities/TrainerInvite'

const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return { ...actual, useNavigate: () => mockNavigate }
})

const invite: TrainerInviteLookup = {
  id: 'inv-1',
  trainerId: 't-1',
  trainerName: 'Coach Alex',
  trainerEmail: 'alex@x.co',
  status: 'pending',
  requiresEmail: false,
  emailMatches: false,
  isOwnInvite: false,
}

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/join/ABC123DEF456']}>
      <Routes>
        <Route path="/join/:code" element={<JoinTrainerPage />} />
      </Routes>
    </MemoryRouter>
  )

const lookupReturns = (value: TrainerInviteLookup | null) =>
  useTrainerConnectionsStore.setState({ lookupInvite: vi.fn().mockResolvedValue(value) })

describe('JoinTrainerPage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows the invite with an explanation and accepts it', async () => {
    lookupReturns(invite)
    const acceptInviteCode = vi.fn().mockResolvedValue({})
    useTrainerConnectionsStore.setState({ acceptInviteCode })
    renderPage()

    expect(await screen.findByText('Coach Alex wants to coach you')).toBeInTheDocument()
    expect(screen.getByText(/disconnect anytime/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))

    expect(await screen.findByText("You're connected")).toBeInTheDocument()
    expect(acceptInviteCode).toHaveBeenCalledWith('ABC123DEF456')
  })

  it('declining a link invite just leaves', async () => {
    lookupReturns(invite)
    const declineInvite = vi.fn()
    useTrainerConnectionsStore.setState({ declineInvite })
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Decline' }))
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/routines', { replace: true }))
    expect(declineInvite).not.toHaveBeenCalled()
  })

  it('declining an email invite records the decline', async () => {
    lookupReturns({ ...invite, requiresEmail: true, emailMatches: true })
    const declineInvite = vi.fn().mockResolvedValue(undefined)
    useTrainerConnectionsStore.setState({ declineInvite })
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Decline' }))
    await waitFor(() => expect(declineInvite).toHaveBeenCalledWith('inv-1'))
  })

  it.each([
    ['invalid or used', null, 'Invite not found'],
    ['own invite', { ...invite, isOwnInvite: true }, 'This is your own invite'],
    ['already accepted', { ...invite, status: 'active' as const }, 'Already connected'],
    ['sent to another email', { ...invite, requiresEmail: true, emailMatches: false }, 'This invite is for someone else'],
  ])('handles %s', async (_label, value, heading) => {
    lookupReturns(value)
    renderPage()
    expect(await screen.findByText(heading)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Accept' })).not.toBeInTheDocument()
  })

  it('shows accept errors from the server', async () => {
    lookupReturns(invite)
    useTrainerConnectionsStore.setState({ acceptInviteCode: vi.fn().mockRejectedValue(new Error('Invite not found or no longer valid')) })
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Accept' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('no longer valid')
  })
})
