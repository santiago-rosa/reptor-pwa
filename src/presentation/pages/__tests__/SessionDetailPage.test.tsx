import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { SessionDetailPage } from '../SessionDetailPage'
import { useWorkoutHistoryStore } from '../../stores/workoutHistoryStore'
import { useOfflineQueueStore } from '../../stores/offlineQueueStore'
import { usePlanStore } from '../../stores/planStore'
import { useRoutineStore } from '../../stores/routineStore'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'

const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

describe('SessionDetailPage', () => {
  const sampleSession: WorkoutSession = {
    id: 'session-123',
    title: 'Leg Day Annihilation',
    startedAt: '2026-11-20T10:00:00Z',
    finishedAt: '2026-11-20T11:00:00Z',
    exercises: [
      {
        id: 'se-1',
        sessionId: 'session-123',
        exerciseId: 'ex-1',
        exerciseName: 'Barbell Squat',
        orderIndex: 0,
        sets: [
          {
            id: 'set-1',
            sessionExerciseId: 'se-1',
            setNumber: 1,
            weightKg: 100,
            reps: 10,
            rpe: 8.5,
            isCompleted: true,
          },
          {
            id: 'set-2',
            sessionExerciseId: 'se-1',
            setNumber: 2,
            weightKg: 110,
            reps: 8,
            isCompleted: true,
          },
          {
            id: 'set-3',
            sessionExerciseId: 'se-1',
            setNumber: 3,
            weightKg: 120,
            reps: 5,
            isCompleted: false,
          },
        ],
      },
    ],
  }

  beforeEach(() => {
    vi.clearAllMocks()
    useWorkoutHistoryStore.setState({
      sessions: [],
      selectedSession: null,
      loading: false,
      error: null,
      fetchSessionById: vi.fn(),
      clearSelectedSession: vi.fn(),
    })
    useOfflineQueueStore.setState({ pendingSessions: [] })
    usePlanStore.setState({ plans: [], fetchPlans: vi.fn().mockResolvedValue(undefined) })
  })

  it('renders loading skeleton when fetching', () => {
    useWorkoutHistoryStore.setState({
      selectedSession: null,
      loading: true,
    })

    const { container } = render(
      <MemoryRouter initialEntries={['/history/session-123']}>
        <Routes>
          <Route path="/history/:id" element={<SessionDetailPage />} />
        </Routes>
      </MemoryRouter>
    )

    expect(container.querySelector('.animate-pulse')).toBeInTheDocument()
  })

  it('renders not found state when session does not exist', () => {
    useWorkoutHistoryStore.setState({
      selectedSession: null,
      loading: false,
    })

    render(
      <MemoryRouter initialEntries={['/history/unknown']}>
        <Routes>
          <Route path="/history/:id" element={<SessionDetailPage />} />
        </Routes>
      </MemoryRouter>
    )

    expect(screen.getByText('Workout Session Not Found')).toBeInTheDocument()
    const backBtn = screen.getByRole('button', { name: /back to history/i })
    fireEvent.click(backBtn)

    expect(mockNavigate).toHaveBeenCalledWith('/history')
  })

  it('renders full session details including metrics and exercise sets', () => {
    useWorkoutHistoryStore.setState({
      selectedSession: sampleSession,
      loading: false,
    })

    render(
      <MemoryRouter initialEntries={['/history/session-123']}>
        <Routes>
          <Route path="/history/:id" element={<SessionDetailPage />} />
        </Routes>
      </MemoryRouter>
    )

    expect(screen.getByText('Leg Day Annihilation')).toBeInTheDocument()
    expect(screen.getByText('1h')).toBeInTheDocument() // 60 min
    expect(screen.getByText('2')).toBeInTheDocument() // 2 completed sets
    expect(screen.getAllByText(/1,880 kg/i)).toHaveLength(2) // 100*10 + 110*8 = 1880 (top summary + exercise header)
    expect(screen.getByText('Barbell Squat')).toBeInTheDocument()

    // Check set rows
    expect(screen.getByText('#1')).toBeInTheDocument()
    expect(screen.getByText('#2')).toBeInTheDocument()
    expect(screen.getByText('#3')).toBeInTheDocument()
    expect(screen.getByText('RPE')).toBeInTheDocument()
    expect(screen.getByText('8.5')).toBeInTheDocument()
    expect(screen.getAllByText('Done')).toHaveLength(2)
    expect(screen.getByText('Skipped')).toBeInTheDocument()

    // Test back button
    const backBtn = screen.getByRole('button', { name: /back to history/i })
    fireEvent.click(backBtn)
    expect(mockNavigate).toHaveBeenCalledWith('/history')
  })

  it('renders queued offline session details without calling fetchSessionById', () => {
    const fetchSessionById = vi.fn()
    useWorkoutHistoryStore.setState({
      selectedSession: null,
      loading: false,
      fetchSessionById,
    })
    useOfflineQueueStore.setState({
      pendingSessions: [sampleSession],
    })

    render(
      <MemoryRouter initialEntries={['/history/session-123']}>
        <Routes>
          <Route path="/history/:id" element={<SessionDetailPage />} />
        </Routes>
      </MemoryRouter>
    )

    expect(screen.getByText('Leg Day Annihilation')).toBeInTheDocument()
    expect(screen.getByText('Barbell Squat')).toBeInTheDocument()
    expect(screen.getByText('Pending sync')).toBeInTheDocument()
    expect(fetchSessionById).not.toHaveBeenCalled()
  })

  it('saves a past workout as the athlete\'s own routine', async () => {
    const createRoutine = vi.fn().mockResolvedValue({ id: 'r-new', name: 'Leg Day Annihilation', exercises: [] })
    useRoutineStore.setState({ createRoutine })
    usePlanStore.setState({
      plans: [
        { id: 'p-me', name: 'My Split', userId: 'me', createdBy: 'me' },
        { id: 'p-coach', name: 'Coach Block', userId: 'me', createdBy: 'coach' },
      ],
    })
    useWorkoutHistoryStore.setState({ selectedSession: sampleSession })

    render(
      <MemoryRouter initialEntries={['/history/session-123']}>
        <Routes>
          <Route path="/history/:id" element={<SessionDetailPage />} />
        </Routes>
      </MemoryRouter>
    )

    expect(usePlanStore.getState().fetchPlans).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Save as routine' }))
    expect(screen.getByText('Save the exercises and sets from this workout as your own routine.')).toBeInTheDocument()
    // Only the athlete's own plans can hold it
    expect(screen.getByRole('option', { name: 'My Split' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Coach Block' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Save Routine' }))
    await waitFor(() =>
      expect(createRoutine).toHaveBeenCalledWith({
        name: 'Leg Day Annihilation',
        planId: null,
        exercises: [{ exerciseId: 'ex-1', orderIndex: 0, sets: 3, repsMin: 5, repsMax: 10, supersetGroup: null }],
      })
    )
    expect(await screen.findByText('Saved "Leg Day Annihilation" to your routines.')).toBeInTheDocument()
  })

  describe('coach review (P20.2)', () => {
    const renderAt = () =>
      render(
        <MemoryRouter initialEntries={['/history/session-123']}>
          <Routes>
            <Route path="/history/:id" element={<SessionDetailPage />} />
          </Routes>
        </MemoryRouter>
      )

    it("shows the coach's feedback, attributed, and the Reviewed badge", () => {
      useWorkoutHistoryStore.setState({
        selectedSession: { ...sampleSession, trainerFeedback: 'Great depth on squats', reviewedAt: '2026-11-21T09:00:00Z', reviewerName: 'Coach Alex' },
      })
      renderAt()
      expect(screen.getByRole('region', { name: 'Coach feedback' })).toHaveTextContent('Feedback from Coach Alex')
      expect(screen.getByText('Great depth on squats')).toBeInTheDocument()
      expect(screen.getByTestId('review-badge')).toHaveTextContent('Reviewed')
    })

    it('shows neither without a review', () => {
      useWorkoutHistoryStore.setState({ selectedSession: sampleSession })
      renderAt()
      expect(screen.queryByRole('region', { name: 'Coach feedback' })).not.toBeInTheDocument()
      expect(screen.queryByTestId('review-badge')).not.toBeInTheDocument()
    })
  })
})
