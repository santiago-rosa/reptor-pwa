import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { TrainerClientDetailPage } from '../trainer/TrainerClientDetailPage'
import { useTrainerClientsStore } from '../../stores/trainerClientsStore'
import { useClientDetailStore } from '../../stores/clientDetailStore'
import { useAuthStore } from '../../stores/authStore'
import type { TrainerClient } from '@/domain/entities/TrainerClient'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'

const link: TrainerClient = {
  id: 'l-1', trainerId: 't', trainerName: null, trainerEmail: null, clientId: 'c-1',
  clientName: 'Maria Lopez', clientEmail: 'maria@x.co', inviteEmail: null, inviteCode: 'AAA111BBB222', status: 'active',
}

const finished = (id: string, startedAt: string, title = 'Push Day'): WorkoutSession => ({
  id, title, startedAt, finishedAt: startedAt, userId: 'c-1',
  exercises: [{ exerciseId: 'e-1', exerciseName: 'Bench Press', orderIndex: 0, sets: [{ setNumber: 1, weightKg: 60, reps: 8, isCompleted: true }] }],
})

const renderPage = (path = '/trainer/clients/c-1') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/trainer/clients/:clientId" element={<TrainerClientDetailPage />} />
        <Route path="/trainer/clients" element={<p>Roster page</p>} />
      </Routes>
    </MemoryRouter>
  )

describe('TrainerClientDetailPage', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: { id: 't' } as never })
    useTrainerClientsStore.setState({
      clients: [link],
      stats: {},
      loading: false,
      error: null,
      hasFetched: true,
      fetchClients: vi.fn().mockResolvedValue(undefined),
      archiveLink: vi.fn().mockResolvedValue(undefined),
    })
    useClientDetailStore.setState({
      clientId: 'c-1',
      plans: [
        { id: 'p-1', name: 'Strength Block', userId: 'c-1', createdBy: 't' },
        { id: 'p-2', name: 'My Own Plan', userId: 'c-1', createdBy: 'c-1' },
      ],
      routines: [
        { id: 'r-1', name: 'Upper A', planId: 'p-1', userId: 'c-1', createdBy: 't', exercises: [] },
        { id: 'r-2', name: 'Mobility', planId: null, userId: 'c-1', createdBy: 't2', createdByName: 'Coach Alex', exercises: [] },
      ],
      sessions: [finished('s-1', new Date().toISOString()), { ...finished('s-open', new Date().toISOString(), 'In progress'), finishedAt: null }],
      loading: false,
      error: null,
      loadClient: vi.fn().mockResolvedValue(undefined),
    })
  })

  it("refreshes the roster and loads this client's data", () => {
    renderPage()
    expect(useTrainerClientsStore.getState().fetchClients).toHaveBeenCalledWith(true)
    expect(useClientDetailStore.getState().loadClient).toHaveBeenCalledWith('c-1')
  })

  it('shows the header and overview stats; only finished sessions count', () => {
    renderPage()
    expect(screen.getByRole('heading', { name: 'Maria Lopez' })).toBeInTheDocument()
    expect(screen.getByText('maria@x.co')).toBeInTheDocument()
    expect(screen.getByText('Last workout: Today')).toBeInTheDocument()
    expect(screen.getAllByText('1 workout')).toHaveLength(2) // 7 and 30 days
    expect(screen.queryByText('In progress')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '+ Create Plan' })).toBeDisabled()
  })

  it('switches between the four tabs', () => {
    renderPage()
    const tabs = screen.getByRole('tablist', { name: 'Client sections' })
    expect(within(tabs).getAllByRole('tab').map((t) => t.textContent)).toEqual(['Overview', 'Plans & Routines', 'History', 'Progress'])

    fireEvent.click(within(tabs).getByRole('tab', { name: 'Plans & Routines' }))
    expect(screen.getByRole('tab', { name: 'Plans & Routines' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getAllByTestId('client-plan')).toHaveLength(2)

    fireEvent.click(within(tabs).getByRole('tab', { name: 'History' }))
    expect(screen.getByText('Push Day')).toBeInTheDocument()
    expect(screen.queryByText('In progress')).not.toBeInTheDocument()

    fireEvent.click(within(tabs).getByRole('tab', { name: 'Progress' }))
    expect(screen.getByRole('button', { name: 'Bench Press' })).toBeInTheDocument()
    expect(screen.getByText("Select an exercise above to see Maria Lopez's progress.")).toBeInTheDocument()
  })

  it('opens the tab from the URL and labels who created each plan/routine', () => {
    renderPage('/trainer/clients/c-1?tab=plans')
    const [own, strength] = screen.getAllByTestId('client-plan') as [HTMLElement, HTMLElement] // sorted by name
    expect(within(strength).getByText('Strength Block')).toBeInTheDocument()
    expect(within(strength).getByText('By you')).toBeInTheDocument()
    // Same author as its plan: no repeated badge on the routine
    expect(within(strength).getAllByText('By you')).toHaveLength(1)
    expect(within(own).getByText('Self-created')).toBeInTheDocument()
    expect(screen.getByText('Routines not in a plan')).toBeInTheDocument()
    expect(screen.getByText('By Coach Alex')).toBeInTheDocument()
  })

  it('shows "not available" for someone who is not an active client, without loading their data', () => {
    useTrainerClientsStore.setState({ clients: [{ ...link, status: 'archived' }] })
    renderPage()
    expect(screen.getByText('Client not available')).toBeInTheDocument()
    expect(useClientDetailStore.getState().loadClient).not.toHaveBeenCalled()
  })

  it('never shows data loaded for a different client', () => {
    useClientDetailStore.setState({ clientId: 'someone-else' })
    renderPage()
    expect(screen.getByLabelText('Loading client data')).toBeInTheDocument()
    expect(screen.queryByText('Push Day')).not.toBeInTheDocument()
  })

  it('unlinks after confirmation and returns to the roster', async () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Unlink client' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText(/lose access/)).toBeInTheDocument()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Keep' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(useTrainerClientsStore.getState().archiveLink).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Unlink client' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Unlink' }))
    await waitFor(() => expect(screen.getByText('Roster page')).toBeInTheDocument())
    expect(useTrainerClientsStore.getState().archiveLink).toHaveBeenCalledWith('l-1')
    expect(useClientDetailStore.getState().clientId).toBeNull()
  })

  it('keeps the dialog open with an error if unlinking fails', async () => {
    useTrainerClientsStore.setState({ archiveLink: vi.fn().mockRejectedValue(new Error('Link not found')) })
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Unlink client' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Unlink' }))
    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent('Link not found')
  })
})
