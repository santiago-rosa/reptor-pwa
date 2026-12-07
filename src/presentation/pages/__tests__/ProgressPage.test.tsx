import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ProgressPage } from '../ProgressPage'
import { useWorkoutHistoryStore } from '../../stores/workoutHistoryStore'
import { useOfflineQueueStore } from '../../stores/offlineQueueStore'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'

describe('ProgressPage', () => {
  beforeEach(() => {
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

  it('renders an empty state when there is no logged data', () => {
    render(<ProgressPage />)
    expect(screen.getByText('No progress data yet')).toBeInTheDocument()
  })

  it('displays error banner and retry button when fetching fails', () => {
    const mockFetch = vi.fn()
    useWorkoutHistoryStore.setState({
      sessions: [],
      loading: false,
      error: 'Failed to connect to database',
      fetchSessions: mockFetch,
    })

    render(<ProgressPage />)

    expect(screen.getByText('Failed to connect to database')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /retry/i }))
    expect(mockFetch).toHaveBeenCalledWith(true)
  })

  it('lists logged exercises as selectable pills and prompts for a selection', () => {
    const sessions: WorkoutSession[] = [
      {
        id: 's-1',
        title: 'Push Day',
        startedAt: '2026-11-10T10:00:00Z',
        finishedAt: '2026-11-10T11:00:00Z',
        exercises: [
          {
            id: 'se-1',
            exerciseId: 'ex-bench',
            exerciseName: 'Bench Press',
            orderIndex: 0,
            sets: [{ setNumber: 1, weightKg: 80, reps: 8, isCompleted: true }],
          },
        ],
      },
    ]
    useWorkoutHistoryStore.setState({ sessions, loading: false, error: null })

    render(<ProgressPage />)

    expect(screen.getByRole('button', { name: 'Bench Press' })).toBeInTheDocument()
    expect(screen.getByText('Select an exercise above to see your progress.')).toBeInTheDocument()
  })

  it('shows the chart with a metric toggle after selecting an exercise', () => {
    const sessions: WorkoutSession[] = [
      {
        id: 's-1',
        title: 'Push Day',
        startedAt: '2026-11-10T10:00:00Z',
        finishedAt: '2026-11-10T11:00:00Z',
        exercises: [
          {
            id: 'se-1',
            exerciseId: 'ex-bench',
            exerciseName: 'Bench Press',
            orderIndex: 0,
            sets: [{ setNumber: 1, weightKg: 80, reps: 8, isCompleted: true }],
          },
        ],
      },
    ]
    useWorkoutHistoryStore.setState({ sessions, loading: false, error: null })

    render(<ProgressPage />)

    fireEvent.click(screen.getByRole('button', { name: 'Bench Press' }))

    expect(screen.getByRole('img', { name: 'Max Weight over time' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Total Volume' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Total Volume' }))
    expect(screen.getByRole('img', { name: 'Total Volume over time' })).toBeInTheDocument()
  })

  it('filters exercise pills by search query', () => {
    const sessions: WorkoutSession[] = [
      {
        id: 's-1',
        title: 'Push Day',
        startedAt: '2026-11-10T10:00:00Z',
        finishedAt: '2026-11-10T11:00:00Z',
        exercises: [
          {
            id: 'se-1',
            exerciseId: 'ex-bench',
            exerciseName: 'Bench Press',
            orderIndex: 0,
            sets: [{ setNumber: 1, weightKg: 80, reps: 8, isCompleted: true }],
          },
          {
            id: 'se-2',
            exerciseId: 'ex-squat',
            exerciseName: 'Back Squat',
            orderIndex: 1,
            sets: [{ setNumber: 1, weightKg: 100, reps: 5, isCompleted: true }],
          },
        ],
      },
    ]
    useWorkoutHistoryStore.setState({ sessions, loading: false, error: null })

    render(<ProgressPage />)

    fireEvent.change(screen.getByPlaceholderText('Search exercises...'), {
      target: { value: 'bench' },
    })

    expect(screen.getByRole('button', { name: 'Bench Press' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Back Squat' })).not.toBeInTheDocument()
  })

  it('merges queued offline sessions into available progress data', () => {
    useWorkoutHistoryStore.setState({ sessions: [], loading: false, error: null })
    useOfflineQueueStore.setState({
      pendingSessions: [
        {
          id: 'offline-1',
          title: 'Offline Legs',
          startedAt: '2026-11-28T10:00:00Z',
          finishedAt: '2026-11-28T10:50:00Z',
          exercises: [
            {
              id: 'se-off',
              exerciseId: 'ex-squat',
              exerciseName: 'Back Squat',
              orderIndex: 0,
              sets: [{ setNumber: 1, weightKg: 110, reps: 5, isCompleted: true }],
            },
          ],
        },
      ],
    })

    render(<ProgressPage />)

    expect(screen.getByRole('button', { name: 'Back Squat' })).toBeInTheDocument()
  })
})
