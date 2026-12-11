import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { TrainerClientsPage } from '../trainer/TrainerClientsPage'
import { useTrainerClientsStore } from '../../stores/trainerClientsStore'
import type { TrainerClient } from '@/domain/entities/TrainerClient'

const base: TrainerClient = {
  id: 'l-1', trainerId: 't', trainerName: null, trainerEmail: null, clientId: 'c-1',
  clientName: 'Maria Lopez', clientEmail: 'maria@x.co', inviteEmail: null, inviteCode: 'AAA111BBB222', status: 'active',
}
const roster: TrainerClient[] = [
  base,
  { ...base, id: 'l-2', clientId: 'c-2', clientName: 'John Smith', clientEmail: 'john@x.co' },
  { ...base, id: 'l-3', clientId: null, clientName: null, clientEmail: null, inviteEmail: 'sam@x.co', status: 'pending' },
  { ...base, id: 'l-4', clientId: 'c-4', clientName: 'Old Client', status: 'archived' },
]

const renderPage = () =>
  render(
    <MemoryRouter>
      <TrainerClientsPage />
    </MemoryRouter>
  )

describe('TrainerClientsPage', () => {
  beforeEach(() => {
    useTrainerClientsStore.setState({
      clients: roster,
      stats: { 'c-1': { clientId: 'c-1', lastWorkoutAt: new Date().toISOString(), workoutsLast7Days: 3, volumeLast7Days: 12450.4, plansCount: 2 } },
      loading: false,
      error: null,
      hasFetched: true,
      fetchClients: vi.fn().mockResolvedValue(undefined),
      archiveLink: vi.fn().mockResolvedValue(undefined),
    })
  })

  describe('needs your feedback (P30.2)', () => {
    const today = new Date()
    const yesterday = new Date(today.getTime() - 86_400_000)

    it('lists unreviewed workouts newest first, each opening its review page', () => {
      useTrainerClientsStore.setState({
        pendingReviews: [
          { sessionId: 's-2', clientId: 'c-2', title: 'Leg Day', startedAt: today.toISOString(), feeling: 5 },
          { sessionId: 's-1', clientId: 'c-1', title: null, startedAt: yesterday.toISOString() },
        ],
      })
      renderPage()
      const section = screen.getByRole('region', { name: /Needs your feedback/ })
      expect(section).toHaveTextContent('2')
      const links = within(section).getAllByRole('link')
      expect(links.map((l) => l.getAttribute('href'))).toEqual(['/trainer/clients/c-2/history/s-2', '/trainer/clients/c-1/history/s-1'])
      expect(links[0]).toHaveAccessibleName('Review Leg Day by John Smith, Today')
      // A workout without a title gets the usual name
      expect(links[1]).toHaveAccessibleName('Review Workout Session by Maria Lopez, Yesterday')
    })

    it('is hidden when nothing is waiting', () => {
      useTrainerClientsStore.setState({ pendingReviews: [] })
      renderPage()
      expect(screen.queryByRole('region', { name: /Needs your feedback/ })).not.toBeInTheDocument()
    })
  })

  it('refreshes the roster on visit', () => {
    renderPage()
    expect(useTrainerClientsStore.getState().fetchClients).toHaveBeenCalledWith(true)
  })

  it('shows active clients with stats in a responsive grid, linking to the detail page', () => {
    renderPage()
    const grid = screen.getByTestId('client-grid')
    expect(grid.className).toContain('grid-cols-1')
    expect(grid.className).toContain('md:grid-cols-2')
    const cards = within(grid).getAllByTestId('client-card')
    expect(cards).toHaveLength(2)
    expect(cards[0]).toHaveTextContent('Maria Lopez')
    expect(cards[0]).toHaveTextContent('Today')
    expect(cards[0]).toHaveTextContent('3 workouts')
    expect(cards[0]).toHaveTextContent('Volume, 7 days12,450 kg')
    expect(cards[0]).toHaveAttribute('href', '/trainer/clients/c-1')
    expect(cards[1]).toHaveTextContent('No workouts yet')
    expect(cards[1]).toHaveTextContent('0 workouts')
    expect(cards[1]).toHaveTextContent('0 kg')
  })

  it('shows tab counts and switches tabs', () => {
    renderPage()
    expect(screen.getByRole('tab', { name: /active 2/i })).toHaveAttribute('aria-selected', 'true')
    fireEvent.click(screen.getByRole('tab', { name: /pending invites 1/i }))
    expect(screen.getByText('sam@x.co')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: /archived 1/i }))
    expect(screen.getByText('Old Client')).toBeInTheDocument()
    expect(screen.getByText('No longer connected')).toBeInTheDocument()
  })

  it('opens an unlinked client as a read-only record; a closed invite is not a link', () => {
    useTrainerClientsStore.setState({
      clients: [
        { ...base, id: 'l-4', clientId: 'c-4', clientName: 'Old Client', status: 'archived', endedAt: '2026-11-20T10:00:00Z' },
        { ...base, id: 'l-5', clientId: null, clientName: null, clientEmail: null, inviteEmail: 'gone@x.co', status: 'archived' },
      ],
    })
    renderPage()
    fireEvent.click(screen.getByRole('tab', { name: /archived 2/i }))
    expect(screen.getByRole('link', { name: /Old Client/ })).toHaveAttribute('href', '/trainer/clients/c-4')
    expect(screen.getByText(/No longer connected · since/)).toBeInTheDocument()
    expect(screen.getByText('Invite closed')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /gone@x\.co/ })).not.toBeInTheDocument()
  })

  it('searches within the current tab', () => {
    renderPage()
    fireEvent.change(screen.getByLabelText('Search clients'), { target: { value: 'john' } })
    expect(screen.getAllByTestId('client-card')).toHaveLength(1)
    expect(screen.getByText('John Smith')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Search clients'), { target: { value: 'nobody' } })
    expect(screen.getByText('No matches')).toBeInTheDocument()
  })

  it('cancels a pending invite after confirmation', async () => {
    renderPage()
    fireEvent.click(screen.getByRole('tab', { name: /pending invites/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(useTrainerClientsStore.getState().archiveLink).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel invite' }))
    await waitFor(() => expect(useTrainerClientsStore.getState().archiveLink).toHaveBeenCalledWith('l-3'))
  })

  it('shows an empty state with an invite action', () => {
    useTrainerClientsStore.setState({ clients: [] })
    renderPage()
    expect(screen.getByText('No clients yet')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Invite a client' }))
    expect(screen.getByRole('dialog', { name: /invite a client/i })).toBeInTheDocument()
  })

  it('shows a load error when nothing has been fetched', () => {
    useTrainerClientsStore.setState({ clients: [], hasFetched: false, error: 'Failed to fetch clients: offline' })
    renderPage()
    expect(screen.getByRole('alert')).toHaveTextContent('offline')
  })
})
