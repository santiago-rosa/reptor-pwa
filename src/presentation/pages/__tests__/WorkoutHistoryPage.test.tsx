import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { WorkoutHistoryPage } from '../WorkoutHistoryPage'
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

describe('WorkoutHistoryPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useWorkoutHistoryStore.setState({
      sessions: [],
      loading: false,
      error: null,
      fetchSessions: vi.fn(),
      revalidate: vi.fn().mockResolvedValue(undefined),
      _hasHydrated: true,
      lastFetchedAt: Date.now(),
    })
    useOfflineQueueStore.setState({ pendingSessions: [] })
  })

  it('renders loading skeleton when loading and no sessions', () => {
    useWorkoutHistoryStore.setState({
      sessions: [],
      loading: true,
      error: null,
    })

    const { container } = render(
      <MemoryRouter>
        <WorkoutHistoryPage />
      </MemoryRouter>
    )

    expect(screen.getByText('Workout History')).toBeInTheDocument()
    // 3 animated skeleton cards
    expect(container.querySelectorAll('.animate-pulse')).toHaveLength(3)
  })

  it('renders empty state with navigation action when no sessions exist', () => {
    useWorkoutHistoryStore.setState({
      sessions: [],
      loading: false,
      error: null,
    })

    render(
      <MemoryRouter>
        <WorkoutHistoryPage />
      </MemoryRouter>
    )

    expect(screen.getByText('No workouts logged yet')).toBeInTheDocument()
    const goBtn = screen.getByRole('button', { name: /go to routines/i })
    fireEvent.click(goBtn)

    expect(mockNavigate).toHaveBeenCalledWith('/routines')
  })

  it('displays error banner and retry button when fetching fails', () => {
    const mockFetch = vi.fn()
    useWorkoutHistoryStore.setState({
      sessions: [],
      loading: false,
      error: 'Failed to connect to database',
      fetchSessions: mockFetch,
    })

    render(
      <MemoryRouter>
        <WorkoutHistoryPage />
      </MemoryRouter>
    )

    expect(screen.getByText('Failed to connect to database')).toBeInTheDocument()
    const retryBtn = screen.getByRole('button', { name: /retry/i })
    fireEvent.click(retryBtn)

    expect(mockFetch).toHaveBeenCalledWith(true)
  })

  it('renders workout sessions list sorted newest first and navigates on click', () => {
    const mockSessions: WorkoutSession[] = [
      {
        id: 'session-1',
        title: 'Push Day',
        startedAt: '2026-11-20T10:00:00Z',
        finishedAt: '2026-11-20T10:50:00Z',
        exercises: [
          {
            id: 'se-1',
            sessionId: 'session-1',
            exerciseId: 'ex-1',
            exerciseName: 'Bench Press',
            orderIndex: 0,
            sets: [
              { id: 'set-1', sessionExerciseId: 'se-1', setNumber: 1, weightKg: 80, reps: 10, isCompleted: true },
            ],
          },
        ],
      },
      {
        id: 'session-2',
        title: 'Pull Day',
        startedAt: '2026-11-18T10:00:00Z',
        finishedAt: '2026-11-18T10:45:00Z',
        exercises: [
          {
            id: 'se-2',
            sessionId: 'session-2',
            exerciseId: 'ex-2',
            exerciseName: 'Lat Pulldown',
            orderIndex: 0,
            sets: [
              { id: 'set-2', sessionExerciseId: 'se-2', setNumber: 1, weightKg: 60, reps: 12, isCompleted: true },
            ],
          },
        ],
      },
    ]

    useWorkoutHistoryStore.setState({
      sessions: mockSessions,
      loading: false,
      error: null,
    })

    render(
      <MemoryRouter>
        <WorkoutHistoryPage />
      </MemoryRouter>
    )

    expect(screen.getByText('Push Day')).toBeInTheDocument()
    expect(screen.getByText('Pull Day')).toBeInTheDocument()
    expect(screen.getByText('2 workouts')).toBeInTheDocument()

    // Click on Push Day card
    const pushCard = screen.getByText('Push Day').closest('[role="button"]')!
    fireEvent.click(pushCard)

    expect(mockNavigate).toHaveBeenCalledWith('/history/session-1')
  })

  it('merges queued offline sessions into history list immediately', () => {
    useWorkoutHistoryStore.setState({
      sessions: [
        {
          id: 'synced-1',
          title: 'Synced Pull',
          startedAt: '2026-11-20T10:00:00Z',
          finishedAt: '2026-11-20T10:45:00Z',
          exercises: [],
        },
      ],
      loading: false,
      error: null,
    })
    useOfflineQueueStore.setState({
      pendingSessions: [
        {
          id: 'offline-1',
          title: 'Offline Legs',
          startedAt: '2026-11-28T10:00:00Z',
          finishedAt: '2026-11-28T10:50:00Z',
          exercises: [],
        },
      ],
    })

    render(
      <MemoryRouter>
        <WorkoutHistoryPage />
      </MemoryRouter>
    )

    expect(screen.getByText('Offline Legs')).toBeInTheDocument()
    expect(screen.getByText('Synced Pull')).toBeInTheDocument()
    expect(screen.getByText('2 workouts')).toBeInTheDocument()
    expect(screen.getAllByText('Pending sync')).toHaveLength(1)
  })

  describe('instant navigation (P22.2)', () => {
    const cached: WorkoutSession = { id: 's-c', title: 'Cached Legs', startedAt: '2026-12-06T10:00:00Z', finishedAt: '2026-12-06T11:00:00Z', exercises: [] }
    const renderPage = () =>
      render(
        <MemoryRouter>
          <WorkoutHistoryPage />
        </MemoryRouter>
      )

    it('shows cached workouts with no loading state while a refresh runs', () => {
      useWorkoutHistoryStore.setState({ sessions: [cached], loading: true })
      const { container } = renderPage()
      expect(screen.getByText('Cached Legs')).toBeInTheDocument()
      expect(container.querySelectorAll('.animate-pulse')).toHaveLength(0)
      expect(useWorkoutHistoryStore.getState().revalidate).toHaveBeenCalledWith()
      expect(useWorkoutHistoryStore.getState().fetchSessions).not.toHaveBeenCalled()
    })

    it('flashes neither a skeleton nor "No workouts" before the cache has loaded', () => {
      useWorkoutHistoryStore.setState({ _hasHydrated: false })
      const { container } = renderPage()
      expect(screen.queryByText('No workouts logged yet')).not.toBeInTheDocument()
      expect(container.querySelectorAll('.animate-pulse')).toHaveLength(0)
    })

    it('says "loading", not "empty", on a device that never loaded history', () => {
      useWorkoutHistoryStore.setState({ lastFetchedAt: null })
      const { container } = renderPage()
      expect(screen.queryByText('No workouts logged yet')).not.toBeInTheDocument()
      expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0)
    })
  })

  it('exports once plans and routines are loaded too (P43.1)', () => {
    const revalidatePlans = vi.fn().mockResolvedValue(undefined)
    const revalidateRoutines = vi.fn().mockResolvedValue(undefined)
    usePlanStore.setState({ plans: [], error: null, lastFetchedAt: null, revalidate: revalidatePlans })
    useRoutineStore.setState({ routines: [], error: null, lastFetchedAt: Date.now(), revalidate: revalidateRoutines })
    render(
      <MemoryRouter>
        <WorkoutHistoryPage />
      </MemoryRouter>
    )
    fireEvent.click(screen.getByRole('button', { name: 'Export' }))
    expect(revalidatePlans).toHaveBeenCalled()
    expect(revalidateRoutines).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Copy for an AI chat' })).toBeDisabled()
    act(() => {
      void usePlanStore.setState({ lastFetchedAt: Date.now() })
    })
    expect(screen.getByRole('button', { name: 'Copy for an AI chat' })).toBeEnabled()
  })
})
