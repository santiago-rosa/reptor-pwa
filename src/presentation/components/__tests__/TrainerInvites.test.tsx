import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { PendingTrainerInvites } from '../PendingTrainerInvites'
import { MyTrainersSection } from '../MyTrainersSection'
import { InviteClientModal } from '../InviteClientModal'
import { useAuthStore } from '../../stores/authStore'
import { useTrainerConnectionsStore } from '../../stores/trainerConnectionsStore'
import { useTrainerClientsStore } from '../../stores/trainerClientsStore'
import { useRoutineStore } from '../../stores/routineStore'
import { usePlanStore } from '../../stores/planStore'
import type { TrainerClient } from '@/domain/entities/TrainerClient'

const link: TrainerClient = {
  id: 'tc-1',
  trainerId: 't-1',
  trainerName: 'Coach Alex',
  trainerEmail: 'alex@x.co',
  clientId: 'me',
  clientName: null,
  clientEmail: null,
  inviteEmail: null,
  inviteCode: 'ABC123DEF456',
  status: 'active',
}

// Accepting/disconnecting refreshes the library; keep it network-free
beforeEach(() => {
  useRoutineStore.setState({ fetchRoutines: vi.fn().mockResolvedValue(undefined) })
  usePlanStore.setState({ fetchPlans: vi.fn().mockResolvedValue(undefined) })
})

describe('PendingTrainerInvites', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: { id: 'me' } })
    useTrainerConnectionsStore.setState({
      pendingInvites: [{ id: 'inv-1', trainerId: 't-1', trainerName: 'Coach Alex', trainerEmail: 'alex@x.co' }],
      fetchConnections: vi.fn().mockResolvedValue(undefined),
    })
  })

  it('renders nothing without invites', () => {
    useTrainerConnectionsStore.setState({ pendingInvites: [] })
    const { container } = render(<PendingTrainerInvites />)
    expect(container).toBeEmptyDOMElement()
  })

  it('loads invites for the signed-in user and explains the access granted', () => {
    render(<PendingTrainerInvites />)
    expect(useTrainerConnectionsStore.getState().fetchConnections).toHaveBeenCalled()
    expect(screen.getByText('Coach Alex wants to coach you')).toBeInTheDocument()
    expect(screen.getByText(/view your workout history/i)).toBeInTheDocument()
  })

  it('accepts and declines', async () => {
    const acceptInvite = vi.fn().mockResolvedValue(link)
    const declineInvite = vi.fn().mockResolvedValue(undefined)
    useTrainerConnectionsStore.setState({ acceptInvite, declineInvite })
    render(<PendingTrainerInvites />)

    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))
    await waitFor(() => expect(acceptInvite).toHaveBeenCalledWith('inv-1'))
    // A re-linked coach's plans come back
    await waitFor(() => expect(useRoutineStore.getState().fetchRoutines).toHaveBeenCalledWith(true))
    expect(usePlanStore.getState().fetchPlans).toHaveBeenCalledWith(true)
    fireEvent.click(screen.getByRole('button', { name: 'Decline' }))
    await waitFor(() => expect(declineInvite).toHaveBeenCalledWith('inv-1'))
  })

  it('shows server errors', async () => {
    useTrainerConnectionsStore.setState({ acceptInvite: vi.fn().mockRejectedValue(new Error('Invite not found or no longer valid')) })
    render(<PendingTrainerInvites />)
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('no longer valid')
  })
})

describe('MyTrainersSection', () => {
  beforeEach(() => {
    useTrainerConnectionsStore.setState({ trainers: [link], fetchConnections: vi.fn().mockResolvedValue(undefined) })
  })

  it('requires confirmation before disconnecting', async () => {
    const disconnectTrainer = vi.fn().mockResolvedValue(undefined)
    useTrainerConnectionsStore.setState({ disconnectTrainer })
    render(<MyTrainersSection />)

    expect(screen.getByText('Coach Alex')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect' }))
    expect(disconnectTrainer).not.toHaveBeenCalled()
    expect(screen.getByText(/will be removed from your routines/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /confirm disconnect/i }))
    await waitFor(() => expect(disconnectTrainer).toHaveBeenCalledWith('tc-1'))
    // The coach's plans leave with them
    await waitFor(() => expect(useRoutineStore.getState().fetchRoutines).toHaveBeenCalledWith(true))
    expect(usePlanStore.getState().fetchPlans).toHaveBeenCalledWith(true)
  })

  it('can cancel', () => {
    render(<MyTrainersSection />)
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText(/will be removed from your routines/i)).not.toBeInTheDocument()
  })
})

describe('InviteClientModal', () => {
  it('creates an email invite and shows the shareable link', async () => {
    const inviteClient = vi.fn().mockResolvedValue({ ...link, status: 'pending', clientId: null, inviteEmail: 'a@b.co' })
    useTrainerClientsStore.setState({ inviteClient })
    render(<InviteClientModal isOpen onClose={vi.fn()} />)

    fireEvent.change(screen.getByLabelText(/client email/i), { target: { value: 'a@b.co' } })
    fireEvent.click(screen.getByRole('button', { name: /create invite/i }))

    expect(await screen.findByTestId('invite-link')).toHaveTextContent(`${window.location.origin}/join/ABC123DEF456`)
    expect(inviteClient).toHaveBeenCalledWith('a@b.co')
    expect(screen.getByText(/invite ready for a@b.co/i)).toBeInTheDocument()
  })

  it('creates a link invite when the email is empty', async () => {
    const inviteClient = vi.fn().mockResolvedValue({ ...link, status: 'pending', clientId: null })
    useTrainerClientsStore.setState({ inviteClient })
    render(<InviteClientModal isOpen onClose={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /create invite/i }))
    expect(await screen.findByText(/share this link/i)).toBeInTheDocument()
    expect(inviteClient).toHaveBeenCalledWith('')
  })

  it('shows server errors', async () => {
    useTrainerClientsStore.setState({ inviteClient: vi.fn().mockRejectedValue(new Error('This athlete is already your client')) })
    render(<InviteClientModal isOpen onClose={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /create invite/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('already your client')
  })
})
