import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { TrainerSessionDetailPage } from '../trainer/TrainerSessionDetailPage'
import { useTrainerClientsStore } from '../../stores/trainerClientsStore'
import { useClientDetailStore } from '../../stores/clientDetailStore'
import type { TrainerClient } from '@/domain/entities/TrainerClient'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'

const link: TrainerClient = {
  id: 'l-1', trainerId: 't', trainerName: null, trainerEmail: null, clientId: 'c-1',
  clientName: 'Maria Lopez', clientEmail: 'maria@x.co', inviteEmail: null, inviteCode: 'AAA111BBB222', status: 'active',
}

const session: WorkoutSession = {
  id: 's-1',
  title: 'Leg Day',
  userId: 'c-1',
  startedAt: '2026-11-20T10:00:00Z',
  finishedAt: '2026-11-20T11:05:00Z',
  exercises: [
    {
      id: 'se-1', exerciseId: 'e-1', exerciseName: 'Barbell Squat', orderIndex: 0,
      sets: [
        { id: 'x1', setNumber: 1, weightKg: 100, reps: 10, rpe: 8.5, isCompleted: true },
        { id: 'x2', setNumber: 2, weightKg: 110, reps: 8, isCompleted: true },
        { id: 'x3', setNumber: 3, weightKg: 120, reps: 5, isCompleted: false },
      ],
    },
  ],
}

const renderPage = (path = '/trainer/clients/c-1/history/s-1') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/trainer/clients/:clientId/history/:sessionId" element={<TrainerSessionDetailPage />} />
      </Routes>
    </MemoryRouter>
  )

describe('TrainerSessionDetailPage', () => {
  beforeEach(() => {
    useTrainerClientsStore.setState({ clients: [link], hasFetched: true, fetchClients: vi.fn().mockResolvedValue(undefined) })
  })

  it("shows every set, weight, reps and RPE, with duration and volume, read-only", async () => {
    const fetchSession = vi.fn().mockResolvedValue(session)
    useClientDetailStore.setState({ fetchSession })
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Leg Day' })).toBeInTheDocument()
    expect(fetchSession).toHaveBeenCalledWith('c-1', 's-1')
    expect(screen.getByText('Logged by Maria Lopez · read-only')).toBeInTheDocument()
    expect(screen.getByText('Barbell Squat')).toBeInTheDocument()
    expect(screen.getByText('8.5')).toBeInTheDocument() // RPE
    expect(screen.getByText('1h 5m')).toBeInTheDocument() // duration
    expect(screen.getAllByText('1,880 kg')).toHaveLength(2) // completed sets only: 100×10 + 110×8 (total + exercise)
    expect(screen.getByText('Skipped')).toBeInTheDocument()
    // Nothing editable: no buttons on the page, only the back link
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: "Back to Maria Lopez's history" })).toHaveAttribute('href', '/trainer/clients/c-1?tab=history')
  })

  it("explains when a workout isn't available (e.g. logged after the client disconnected)", async () => {
    useClientDetailStore.setState({ fetchSession: vi.fn().mockResolvedValue(null) })
    renderPage()
    expect(await screen.findByRole('heading', { name: 'Workout not available' })).toBeInTheDocument()
    expect(screen.getByText(/logged after Maria Lopez disconnected/)).toBeInTheDocument()
  })

  it('shows the error when loading fails', async () => {
    useClientDetailStore.setState({ fetchSession: vi.fn().mockRejectedValue(new Error('Network down')) })
    renderPage()
    expect(await screen.findByText('Network down')).toBeInTheDocument()
  })

  it('still works before the roster has loaded (deep link)', async () => {
    useTrainerClientsStore.setState({ clients: [], hasFetched: false })
    useClientDetailStore.setState({ fetchSession: vi.fn().mockResolvedValue(session) })
    renderPage()
    expect(await screen.findByRole('heading', { name: 'Leg Day' })).toBeInTheDocument()
    expect(useTrainerClientsStore.getState().fetchClients).toHaveBeenCalled()
    expect(screen.getByRole('link', { name: 'Back to history' })).toBeInTheDocument()
  })
})
