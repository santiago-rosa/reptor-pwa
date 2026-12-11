import { describe, it, expect, vi, beforeEach, onTestFinished } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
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
    // The sets stay read-only: the only action is the coach's review (P20.2)
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Mark as reviewed'])
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument()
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

  describe('review (P20.2)', () => {
    it('saves feedback, marks the workout reviewed and shows it', async () => {
      useClientDetailStore.setState({ fetchSession: vi.fn().mockResolvedValue(session) })
      const reviewSession = vi.fn().mockResolvedValue({ trainerFeedback: 'Great depth', reviewedAt: '2026-11-21T09:00:00Z', reviewedBy: 't' })
      useClientDetailStore.setState({ reviewSession })
      useTrainerClientsStore.setState({ pendingReviews: [{ sessionId: 's-1', clientId: 'c-1', title: null, startedAt: new Date().toISOString() }] })
      renderPage()

      fireEvent.change(await screen.findByLabelText('Feedback for Maria Lopez'), { target: { value: 'Great depth' } })
      fireEvent.click(screen.getByRole('button', { name: 'Save & mark reviewed' }))

      await waitFor(() => expect(reviewSession).toHaveBeenCalledWith('s-1', { feedback: 'Great depth', reviewed: true }))
      expect(await screen.findByRole('status')).toHaveTextContent('Feedback saved and marked as reviewed.')
      expect(screen.getByTestId('review-badge')).toHaveTextContent('Reviewed')
      expect(screen.getByRole('button', { name: 'Unmark reviewed' })).toBeInTheDocument()
      // P30.2: it leaves the "needs your feedback" list
      expect(useTrainerClientsStore.getState().pendingReviews).toEqual([])
    })

    it('can unmark a review and keeps the feedback', async () => {
      useClientDetailStore.setState({
        fetchSession: vi.fn().mockResolvedValue({ ...session, trainerFeedback: 'Brace', reviewedAt: '2026-11-21T09:00:00Z' }),
        reviewSession: vi.fn().mockResolvedValue({ trainerFeedback: 'Brace', reviewedAt: null, reviewedBy: 't' }),
      })
      const syncPendingReview = vi.fn()
      const realSync = useTrainerClientsStore.getState().syncPendingReview
      useTrainerClientsStore.setState({ syncPendingReview })
      onTestFinished(() => useTrainerClientsStore.setState({ syncPendingReview: realSync }))
      renderPage()
      fireEvent.click(await screen.findByRole('button', { name: 'Unmark reviewed' }))
      await waitFor(() =>
        expect(useClientDetailStore.getState().reviewSession).toHaveBeenCalledWith('s-1', { feedback: 'Brace', reviewed: false })
      )
      expect(await screen.findByTestId('review-badge')).toHaveTextContent('Coach feedback')
      // P30.2: unmarked, it's pending again
      expect(syncPendingReview).toHaveBeenCalledWith(expect.objectContaining({ sessionId: 's-1', clientId: 'c-1' }), false)
    })

    it('shows the server error', async () => {
      useClientDetailStore.setState({
        fetchSession: vi.fn().mockResolvedValue(session),
        reviewSession: vi.fn().mockRejectedValue(new Error('Workout not found')),
      })
      renderPage()
      fireEvent.click(await screen.findByRole('button', { name: 'Mark as reviewed' }))
      expect(await screen.findByRole('alert')).toHaveTextContent('Workout not found')
    })

    it('an ex-coach reads the feedback but cannot review', async () => {
      useTrainerClientsStore.setState({ clients: [{ ...link, status: 'archived' }] })
      useClientDetailStore.setState({
        fetchSession: vi.fn().mockResolvedValue({ ...session, trainerFeedback: 'Brace', reviewerName: 'Coach Alex' }),
      })
      renderPage()
      expect(await screen.findByRole('region', { name: 'Coach feedback' })).toHaveTextContent('Feedback from Coach Alex')
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
    })
  })
})
