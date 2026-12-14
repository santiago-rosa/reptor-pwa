import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act, waitFor, cleanup, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { WorkoutSessionPage, formatTimer } from '../WorkoutSessionPage'
import { useWorkoutSessionStore } from '../../stores/workoutSessionStore'
import { useWorkoutHistoryStore } from '../../stores/workoutHistoryStore'
import { useOfflineQueueStore } from '../../stores/offlineQueueStore'
import { useDisplayPrefsStore, DISPLAY_PREFS_KEY } from '../../stores/displayPrefsStore'
import { useInstallPromptStore } from '../../stores/installPromptStore'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'

const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

describe('formatTimer', () => {
  it('formats seconds into MM:SS format', () => {
    expect(formatTimer(0)).toBe('00:00')
    expect(formatTimer(59)).toBe('00:59')
    expect(formatTimer(65)).toBe('01:05')
    expect(formatTimer(600)).toBe('10:00')
  })

  it('formats hours into HH:MM:SS format when over 1 hour', () => {
    expect(formatTimer(3600)).toBe('01:00:00')
    expect(formatTimer(3665)).toBe('01:01:05')
  })
})

describe('WorkoutSessionPage', () => {
  const baseSession: WorkoutSession = {
    id: 'session-123',
    title: 'Chest & Back Workout',
    startedAt: new Date(Date.now() - 125 * 1000).toISOString(), // 2 minutes 5 seconds ago
    exercises: [
      {
        id: 'se-1',
        sessionId: 'session-123',
        exerciseId: 'ex-1',
        exerciseName: 'Bench Press',
        orderIndex: 0,
        sets: [
          {
            id: 'set-1',
            sessionExerciseId: 'se-1',
            setNumber: 1,
            weightKg: 80,
            reps: 8,
            isCompleted: true,
          },
        ],
      },
    ],
  }

  beforeEach(() => {
    vi.clearAllMocks()
    useWorkoutSessionStore.getState().discard()
    useWorkoutSessionStore.setState({ _hasHydrated: true })
    useWorkoutHistoryStore.setState({
      sessions: [],
      fetchSessions: vi.fn(),
    })
    useOfflineQueueStore.setState({ pendingSessions: [] })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('does not redirect to /routines while storage is still hydrating', () => {
    useWorkoutSessionStore.setState({ activeSession: null, _hasHydrated: false })
    render(
      <MemoryRouter initialEntries={['/session']}>
        <Routes>
          <Route path="/session" element={<WorkoutSessionPage />} />
        </Routes>
      </MemoryRouter>
    )

    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('redirects to /routines if active session is null after hydration', () => {
    render(
      <MemoryRouter initialEntries={['/session']}>
        <Routes>
          <Route path="/session" element={<WorkoutSessionPage />} />
        </Routes>
      </MemoryRouter>
    )

    expect(mockNavigate).toHaveBeenCalledWith('/routines', { replace: true })
  })

  it('renders active session title, live elapsed timer, and exercise cards', () => {
    useWorkoutSessionStore.setState({ activeSession: baseSession })

    render(
      <MemoryRouter initialEntries={['/session']}>
        <Routes>
          <Route path="/session" element={<WorkoutSessionPage />} />
        </Routes>
      </MemoryRouter>
    )

    expect(screen.getByText('Chest & Back Workout')).toBeInTheDocument()
    expect(screen.getByTestId('session-timer')).toHaveTextContent('02:05')
    expect(screen.getByText('Bench Press')).toBeInTheDocument()
    expect(screen.getByTestId('set-row-1')).toBeInTheDocument()
  })

  it('ticks timer forward every second', () => {
    vi.useFakeTimers()
    const now = 1000000
    vi.setSystemTime(now)

    const sessionWithKnownStart: WorkoutSession = {
      ...baseSession,
      startedAt: new Date(now).toISOString(),
    }
    useWorkoutSessionStore.setState({ activeSession: sessionWithKnownStart })

    render(
      <MemoryRouter initialEntries={['/session']}>
        <Routes>
          <Route path="/session" element={<WorkoutSessionPage />} />
        </Routes>
      </MemoryRouter>
    )

    expect(screen.getByTestId('session-timer')).toHaveTextContent('00:00')

    // Advance 5 seconds
    act(() => {
      vi.advanceTimersByTime(5000)
    })

    expect(screen.getByTestId('session-timer')).toHaveTextContent('00:05')
  })

  it('updates set weight and reps in the store when inputs change', () => {
    useWorkoutSessionStore.setState({ activeSession: baseSession })

    render(
      <MemoryRouter initialEntries={['/session']}>
        <Routes>
          <Route path="/session" element={<WorkoutSessionPage />} />
        </Routes>
      </MemoryRouter>
    )

    const weightInput = screen.getByLabelText(/set 1 weight/i)
    fireEvent.change(weightInput, { target: { value: '90' } })

    const repsInput = screen.getByLabelText(/set 1 reps/i)
    fireEvent.change(repsInput, { target: { value: '10' } })

    const updatedSet = useWorkoutSessionStore.getState().activeSession?.exercises[0]?.sets[0]
    expect(updatedSet?.weightKg).toBe(90)
    expect(updatedSet?.reps).toBe(10)
  })

  it('toggles set completion status in store when check button is clicked', () => {
    useWorkoutSessionStore.setState({ activeSession: baseSession })

    render(
      <MemoryRouter initialEntries={['/session']}>
        <Routes>
          <Route path="/session" element={<WorkoutSessionPage />} />
        </Routes>
      </MemoryRouter>
    )

    const checkBtn = screen.getByRole('button', { name: /toggle set 1 logged/i })
    fireEvent.click(checkBtn)

    const updatedSet = useWorkoutSessionStore.getState().activeSession?.exercises[0]?.sets[0]
    expect(updatedSet?.isCompleted).toBe(false)
  })

  it('adds and removes sets via store actions', () => {
    useWorkoutSessionStore.setState({ activeSession: baseSession })

    render(
      <MemoryRouter initialEntries={['/session']}>
        <Routes>
          <Route path="/session" element={<WorkoutSessionPage />} />
        </Routes>
      </MemoryRouter>
    )

    const addSetBtn = screen.getByRole('button', { name: /add set/i })
    fireEvent.click(addSetBtn)

    expect(screen.getByTestId('set-row-2')).toBeInTheDocument()
    expect(useWorkoutSessionStore.getState().activeSession?.exercises[0]?.sets).toHaveLength(2)

    const removeBtn = screen.getByRole('button', { name: /remove last set/i })
    fireEvent.click(removeBtn)

    expect(screen.queryByTestId('set-row-2')).not.toBeInTheDocument()
    expect(useWorkoutSessionStore.getState().activeSession?.exercises[0]?.sets).toHaveLength(1)
  })

  it('prompts confirmation when Discard is clicked and discards session on confirm', () => {
    useWorkoutSessionStore.setState({ activeSession: baseSession })

    render(
      <MemoryRouter initialEntries={['/session']}>
        <Routes>
          <Route path="/session" element={<WorkoutSessionPage />} />
        </Routes>
      </MemoryRouter>
    )

    const discardBtn = screen.getByRole('button', { name: /^discard$/i })
    fireEvent.click(discardBtn)

    expect(screen.getByText('Discard Workout?')).toBeInTheDocument()

    const confirmBtn = screen.getByRole('button', { name: /discard workout/i })
    fireEvent.click(confirmBtn)

    expect(useWorkoutSessionStore.getState().activeSession).toBeNull()
    expect(mockNavigate).toHaveBeenCalledWith('/routines', { replace: true })
  })

  it('cancels discard when cancel is clicked in confirmation modal', () => {
    useWorkoutSessionStore.setState({ activeSession: baseSession })

    render(
      <MemoryRouter initialEntries={['/session']}>
        <Routes>
          <Route path="/session" element={<WorkoutSessionPage />} />
        </Routes>
      </MemoryRouter>
    )

    const discardBtn = screen.getByRole('button', { name: /^discard$/i })
    fireEvent.click(discardBtn)

    expect(screen.getByText('Discard Workout?')).toBeInTheDocument()

    const cancelBtn = screen.getByRole('button', { name: /^cancel$/i })
    fireEvent.click(cancelBtn)

    expect(screen.queryByText('Discard Workout?')).not.toBeInTheDocument()
    expect(useWorkoutSessionStore.getState().activeSession).not.toBeNull()
  })

  it('navigates to exercise picker in session mode when + Add Exercise is clicked', () => {
    useWorkoutSessionStore.setState({ activeSession: baseSession })

    render(
      <MemoryRouter initialEntries={['/session']}>
        <Routes>
          <Route path="/session" element={<WorkoutSessionPage />} />
        </Routes>
      </MemoryRouter>
    )

    const addExerciseBtn = screen.getByRole('button', { name: /\+ add exercise/i })
    fireEvent.click(addExerciseBtn)

    expect(mockNavigate).toHaveBeenCalledWith('/exercises/pick?mode=session')
  })

  it('renders empty session placeholder with Add Exercise button when session has 0 exercises', () => {
    const emptySession: WorkoutSession = {
      ...baseSession,
      exercises: [],
    }
    useWorkoutSessionStore.setState({ activeSession: emptySession })

    render(
      <MemoryRouter initialEntries={['/session']}>
        <Routes>
          <Route path="/session" element={<WorkoutSessionPage />} />
        </Routes>
      </MemoryRouter>
    )

    expect(screen.getByText('No exercises in this session.')).toBeInTheDocument()

    const addExerciseBtn = screen.getByRole('button', { name: /\+ add exercise/i })
    fireEvent.click(addExerciseBtn)

    expect(mockNavigate).toHaveBeenCalledWith('/exercises/pick?mode=session')
  })

  it('finishes routine-based workout immediately and navigates to /history when all sets are completed', async () => {
    const routineSession: WorkoutSession = {
      ...baseSession,
      routineId: 'routine-123',
    }
    const mockFinish = vi.fn().mockResolvedValue(routineSession)
    useWorkoutSessionStore.setState({
      activeSession: routineSession,
      finishSession: mockFinish,
    })

    render(
      <MemoryRouter initialEntries={['/session']}>
        <Routes>
          <Route path="/session" element={<WorkoutSessionPage />} />
        </Routes>
      </MemoryRouter>
    )

    const finishBtn = screen.getByRole('button', { name: /^finish$/i })
    fireEvent.click(finishBtn)
    fireEvent.click(screen.getByRole('button', { name: /^skip$/i }))

    await waitFor(() => {
      expect(mockFinish).toHaveBeenCalled()
      expect(mockNavigate).toHaveBeenCalledWith('/history')
    })
  })

  it('remembers a finished workout so the install prompt can appear (P22.1)', async () => {
    useInstallPromptStore.setState({ hasFinishedWorkout: false })
    useWorkoutSessionStore.setState({
      activeSession: { ...baseSession, routineId: 'routine-123' },
      finishSession: vi.fn().mockResolvedValue({ ...baseSession, routineId: 'routine-123' }),
    })
    render(
      <MemoryRouter initialEntries={['/session']}>
        <Routes>
          <Route path="/session" element={<WorkoutSessionPage />} />
        </Routes>
      </MemoryRouter>
    )
    fireEvent.click(screen.getByRole('button', { name: /^finish$/i }))
    fireEvent.click(screen.getByRole('button', { name: /^skip$/i }))
    await waitFor(() => expect(useInstallPromptStore.getState().hasFinishedWorkout).toBe(true))
  })

  it('shows warning when incomplete sets exist, and finishes on confirm', async () => {
    const sessionWithIncomplete: WorkoutSession = {
      ...baseSession,
      routineId: 'routine-123',
      exercises: [
        {
          ...baseSession.exercises[0]!,
          sets: [
            {
              id: 'set-1',
              sessionExerciseId: 'se-1',
              setNumber: 1,
              weightKg: 80,
              reps: 8,
              isCompleted: false, // Incomplete!
            },
          ],
        },
      ],
    }

    const mockFinish = vi.fn().mockResolvedValue(sessionWithIncomplete)
    useWorkoutSessionStore.setState({
      activeSession: sessionWithIncomplete,
      finishSession: mockFinish,
    })

    render(
      <MemoryRouter initialEntries={['/session']}>
        <Routes>
          <Route path="/session" element={<WorkoutSessionPage />} />
        </Routes>
      </MemoryRouter>
    )

    const finishBtn = screen.getByRole('button', { name: /^finish$/i })
    fireEvent.click(finishBtn)

    expect(screen.getByText('Incomplete Sets')).toBeInTheDocument()
    expect(screen.getByText(/you have 1 uncompleted set/i)).toBeInTheDocument()

    // Test cancelling warning
    const cancelBtn = screen.getByRole('button', { name: /back to workout/i })
    fireEvent.click(cancelBtn)
    expect(screen.queryByText('Incomplete Sets')).not.toBeInTheDocument()
    expect(mockFinish).not.toHaveBeenCalled()

    // Open again and confirm
    fireEvent.click(finishBtn)
    const confirmFinishBtn = screen.getByRole('button', { name: /finish anyway/i })
    fireEvent.click(confirmFinishBtn)
    fireEvent.click(screen.getByRole('button', { name: /^skip$/i }))

    await waitFor(() => {
      expect(mockFinish).toHaveBeenCalled()
      expect(mockNavigate).toHaveBeenCalledWith('/history')
    })
  })

  it('prompts SaveAsRoutineModal when ad-hoc workout (routineId = null) is finished and navigates to /history on Skip', async () => {
    // baseSession has routineId: null (or undefined)
    const mockFinish = vi.fn().mockResolvedValue(baseSession)
    useWorkoutSessionStore.setState({
      activeSession: baseSession,
      finishSession: mockFinish,
    })

    render(
      <MemoryRouter initialEntries={['/session']}>
        <Routes>
          <Route path="/session" element={<WorkoutSessionPage />} />
        </Routes>
      </MemoryRouter>
    )

    const finishBtn = screen.getByRole('button', { name: /^finish$/i })
    fireEvent.click(finishBtn)
    fireEvent.click(screen.getByRole('button', { name: /^skip$/i }))

    await waitFor(() => {
      expect(mockFinish).toHaveBeenCalled()
      expect(screen.getByText('Save as Routine?')).toBeInTheDocument()
    })

    const skipBtn = screen.getByRole('button', { name: /skip/i })
    fireEvent.click(skipBtn)

    expect(mockNavigate).toHaveBeenCalledWith('/history')
  })

  it('asks how the workout felt before saving, and saves the rating and note with it (P24.4)', async () => {
    const routineSession: WorkoutSession = { ...baseSession, routineId: 'routine-123' }
    const mockFinish = vi.fn(async () => {
      // The rating is on the workout by the time it is saved
      expect(useWorkoutSessionStore.getState().activeSession).toMatchObject({ feeling: 4, feelingNote: 'Slept badly' })
      return routineSession
    })
    useWorkoutSessionStore.setState({ activeSession: routineSession, finishSession: mockFinish })

    render(
      <MemoryRouter initialEntries={['/session']}>
        <Routes>
          <Route path="/session" element={<WorkoutSessionPage />} />
        </Routes>
      </MemoryRouter>
    )

    fireEvent.click(screen.getByRole('button', { name: /^finish$/i }))
    const sheet = screen.getByRole('dialog', { name: /how did you feel/i })
    expect(mockFinish).not.toHaveBeenCalled()

    // Back returns to the workout without saving
    fireEvent.click(screen.getByRole('button', { name: /^back$/i }))
    expect(screen.queryByRole('dialog', { name: /how did you feel/i })).not.toBeInTheDocument()
    expect(mockFinish).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: /^finish$/i }))
    expect(sheet).toBeDefined()
    fireEvent.click(screen.getByRole('radio', { name: 'Good' }))
    fireEvent.change(screen.getByLabelText(/note about how you felt/i), { target: { value: 'Slept badly' } })
    fireEvent.click(screen.getByRole('button', { name: /^save$/i }))

    await waitFor(() => {
      expect(mockFinish).toHaveBeenCalledTimes(1)
      expect(mockNavigate).toHaveBeenCalledWith('/history')
    })
  })

  it('displays error message when finishSession fails', async () => {
    useInstallPromptStore.setState({ hasFinishedWorkout: false })
    const mockFinish = vi.fn().mockRejectedValue(new Error('Network error saving session'))
    useWorkoutSessionStore.setState({
      activeSession: baseSession,
      finishSession: mockFinish,
    })

    render(
      <MemoryRouter initialEntries={['/session']}>
        <Routes>
          <Route path="/session" element={<WorkoutSessionPage />} />
        </Routes>
      </MemoryRouter>
    )

    const finishBtn = screen.getByRole('button', { name: /^finish$/i })
    fireEvent.click(finishBtn)
    fireEvent.click(screen.getByRole('button', { name: /^skip$/i }))

    expect(await screen.findByText('Network error saving session')).toBeInTheDocument()
    expect(useInstallPromptStore.getState().hasFinishedWorkout).toBe(false)
  })

  it('displays previous set performance hints for matching sets and leaves extra sets empty', () => {
    useWorkoutHistoryStore.setState({
      sessions: [
        {
          id: 'prev-session',
          title: 'Previous Chest',
          startedAt: '2026-11-20T10:00:00Z',
          finishedAt: '2026-11-20T11:00:00Z',
          exercises: [
            {
              id: 'se-prev',
              exerciseId: 'ex-1',
              exerciseName: 'Bench Press',
              orderIndex: 0,
              sets: [
                { setNumber: 1, weightKg: 80, reps: 6, rpe: 7, isCompleted: true },
              ],
            },
          ],
        },
      ],
      fetchSessions: vi.fn(),
    })

    const twoSetSession: WorkoutSession = {
      ...baseSession,
      exercises: [
        {
          ...baseSession.exercises[0]!,
          sets: [
            { id: 'set-1', sessionExerciseId: 'se-1', setNumber: 1, weightKg: 82.5, reps: 6, isCompleted: false },
            { id: 'set-2', sessionExerciseId: 'se-1', setNumber: 2, weightKg: 82.5, reps: 6, isCompleted: false },
          ],
        },
      ],
    }

    useWorkoutSessionStore.setState({ activeSession: twoSetSession })

    render(
      <MemoryRouter initialEntries={['/session']}>
        <Routes>
          <Route path="/session" element={<WorkoutSessionPage />} />
        </Routes>
      </MemoryRouter>
    )

    expect(screen.getByTestId('set-hint-1')).toHaveTextContent('Prev: 80kg × 6 @ RPE 7')
    expect(screen.queryByTestId('set-hint-2')).not.toBeInTheDocument()
  })

  it('uses queued offline sessions for previous set performance hints', () => {
    useOfflineQueueStore.setState({
      pendingSessions: [
        {
          id: 'offline-prev-session',
          title: 'Offline Chest',
          startedAt: '2026-11-27T10:00:00Z',
          finishedAt: '2026-11-27T10:50:00Z',
          exercises: [
            {
              id: 'se-offline-prev',
              exerciseId: 'ex-1',
              exerciseName: 'Bench Press',
              orderIndex: 0,
              sets: [
                { setNumber: 1, weightKg: 85, reps: 5, rpe: 8, isCompleted: true },
              ],
            },
          ],
        },
      ],
    })

    useWorkoutSessionStore.setState({ activeSession: baseSession })

    render(
      <MemoryRouter initialEntries={['/session']}>
        <Routes>
          <Route path="/session" element={<WorkoutSessionPage />} />
        </Routes>
      </MemoryRouter>
    )

    expect(screen.getByTestId('set-hint-1')).toHaveTextContent('Prev: 85kg × 5 @ RPE 8')
  })
  describe('coaching notes (P20.1)', () => {
    const renderSession = () =>
      render(
        <MemoryRouter initialEntries={['/session']}>
          <Routes>
            <Route path="/session" element={<WorkoutSessionPage />} />
          </Routes>
        </MemoryRouter>
      )

    it("shows the routine's notes at the top and each exercise's cue in its card", () => {
      useWorkoutSessionStore.setState({
        activeSession: {
          ...baseSession,
          routineNotes: 'Warm up 10 min',
          exercises: baseSession.exercises.map((e) => ({ ...e, routineNotes: 'Elbows tucked' })),
        },
      })
      renderSession()
      expect(screen.getByRole('note', { name: 'Routine notes' })).toHaveTextContent('Warm up 10 min')
      expect(screen.getByRole('note', { name: 'Coaching cue' })).toHaveTextContent('Elbows tucked')
    })

    it('shows no notes for a workout without them', () => {
      useWorkoutSessionStore.setState({ activeSession: baseSession })
      renderSession()
      expect(screen.queryByRole('note')).not.toBeInTheDocument()
    })
  })

  describe('text size (P21.7)', () => {
    const renderPage = () =>
      render(
        <MemoryRouter initialEntries={['/session']}>
          <Routes>
            <Route path="/session" element={<WorkoutSessionPage />} />
          </Routes>
        </MemoryRouter>
      )

    beforeEach(() => {
      localStorage.clear()
      useDisplayPrefsStore.setState({ workoutTextSize: 'normal' })
      useWorkoutSessionStore.setState({ activeSession: baseSession })
    })

    it('opens at Normal size', () => {
      renderPage()
      const screenEl = screen.getByTestId('workout-screen')
      expect(screenEl).toHaveAttribute('data-text-size', 'normal')
      expect(screenEl.style.getPropertyValue('--ts')).toBe('1')
    })

    it('lets the user pick a larger size from the header', () => {
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: 'Text size: Normal' }))
      fireEvent.click(screen.getByRole('radio', { name: 'Extra large' }))

      const screenEl = screen.getByTestId('workout-screen')
      expect(screenEl).toHaveAttribute('data-text-size', 'xlarge')
      expect(screenEl.style.getPropertyValue('--ts')).toBe('1.3')
      expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Text size: Extra large' })).toBeInTheDocument()
    })

    it('keeps the chosen size after a reload', async () => {
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: 'Text size: Normal' }))
      fireEvent.click(screen.getByRole('radio', { name: 'Large' }))
      const saved = localStorage.getItem(DISPLAY_PREFS_KEY)
      expect(saved).toContain('"large"')
      cleanup()

      // Simulate a fresh page load: in-memory state gone, only storage remains
      // (setState also writes to storage, so put the saved value back afterwards)
      useDisplayPrefsStore.setState({ workoutTextSize: 'normal' })
      localStorage.setItem(DISPLAY_PREFS_KEY, saved ?? '')
      await act(async () => {
        await useDisplayPrefsStore.persist.rehydrate()
      })
      renderPage()
      expect(screen.getByTestId('workout-screen')).toHaveAttribute('data-text-size', 'large')
    })

    it('scales the set row and exercise text, which use the ts-* classes', () => {
      renderPage()
      expect(screen.getByLabelText('Set 1 weight')).toHaveClass('ts-xs')
      expect(screen.getByLabelText('Set 1 reps')).toHaveClass('ts-xs')
      // No desktop spinner arrows eating the narrow inputs' width
      expect(screen.getByLabelText('Set 1 weight')).toHaveClass('no-spinner')
      expect(screen.getByRole('button', { name: 'Set 1 RPE' })).toHaveClass('ts-xs')
      expect(screen.getByRole('heading', { name: 'Bench Press' })).toHaveClass('ts-sm')
    })

    it('closes the menu on Escape or a tap outside', () => {
      renderPage()
      const toggle = screen.getByRole('button', { name: 'Text size: Normal' })
      fireEvent.click(toggle)
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()

      fireEvent.click(toggle)
      fireEvent.pointerDown(screen.getByText('Chest & Back Workout'))
      expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
      expect(useDisplayPrefsStore.getState().workoutTextSize).toBe('normal')
    })
  })

  describe('supersets (P24.2b)', () => {
    const set = (id: string, setNumber: number, isCompleted = false) => ({ id, setNumber, weightKg: 50, reps: 10, isCompleted })
    const supersetSession: WorkoutSession = {
      id: 'session-ss',
      title: 'Upper',
      startedAt: new Date().toISOString(),
      exercises: [
        { id: 'se-a', exerciseId: 'ex-bench', exerciseName: 'Bench Press', orderIndex: 0, supersetGroup: 1, sets: [set('a1', 1), set('a2', 2)] },
        { id: 'se-b', exerciseId: 'ex-row', exerciseName: 'Barbell Row', orderIndex: 1, supersetGroup: 1, sets: [set('b1', 1), set('b2', 2)] },
        { id: 'se-c', exerciseId: 'ex-curl', exerciseName: 'Curl', orderIndex: 2, sets: [set('c1', 1)] },
      ],
    }
    const renderPage = () =>
      render(
        <MemoryRouter initialEntries={['/session']}>
          <Routes>
            <Route path="/session" element={<WorkoutSessionPage />} />
          </Routes>
        </MemoryRouter>
      )

    it('brackets a superset with A1/A2 labels and points to the next set as sets are logged', () => {
      useWorkoutSessionStore.setState({ activeSession: supersetSession })
      renderPage()

      const group = screen.getByRole('region', { name: 'Superset A' })
      expect(within(group).getByText('Bench Press')).toBeInTheDocument()
      expect(within(group).getByText('Barbell Row')).toBeInTheDocument()
      expect(within(group).queryByText('Curl')).not.toBeInTheDocument()
      expect(within(group).getAllByTestId('superset-badge').map((b) => b.textContent)).toEqual(['A1', 'A2'])
      expect(screen.getByTestId('superset-up-next')).toHaveTextContent('Up next: Bench Press · set 1')

      fireEvent.click(within(group).getAllByRole('button', { name: /toggle set 1 logged/i })[0]!)
      expect(screen.getByTestId('superset-up-next')).toHaveTextContent('Up next: Barbell Row · set 1')
      fireEvent.click(within(group).getAllByRole('button', { name: /toggle set 1 logged/i })[1]!)
      expect(screen.getByTestId('superset-up-next')).toHaveTextContent('Up next: Bench Press · set 2')
    })

    it('reorders exercises mid-workout from the Reorder button (P24.2c)', () => {
      useWorkoutSessionStore.setState({ activeSession: supersetSession })
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: 'Reorder' }))
      fireEvent.click(screen.getByRole('button', { name: 'Move Curl up' }))
      expect(useWorkoutSessionStore.getState().activeSession!.exercises.map((e) => [e.exerciseName, e.orderIndex, e.supersetGroup])).toEqual([
        ['Bench Press', 0, 1], ['Curl', 1, 1], ['Barbell Row', 2, 1],
      ])
      fireEvent.click(screen.getByRole('button', { name: 'Done' }))
      expect(within(screen.getByRole('region', { name: 'Superset A' })).getAllByTestId('superset-badge').map((b) => b.textContent)).toEqual(['A1', 'A2', 'A3'])
    })

    it('links and unlinks exercises mid-workout', () => {
      useWorkoutSessionStore.setState({ activeSession: supersetSession })
      renderPage()

      fireEvent.click(screen.getByRole('button', { name: 'Link Barbell Row with Curl as a superset' }))
      expect(useWorkoutSessionStore.getState().activeSession!.exercises.map((e) => e.supersetGroup)).toEqual([1, 1, 1])
      expect(within(screen.getByRole('region', { name: 'Superset A' })).getByText('Curl')).toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: 'Unlink Bench Press and Barbell Row' }))
      expect(useWorkoutSessionStore.getState().activeSession!.exercises.map((e) => e.supersetGroup)).toEqual([null, 1, 1])
    })
  })


  describe('prefill from last time (P27.4)', () => {
    const renderPage = () =>
      render(
        <MemoryRouter initialEntries={['/session']}>
          <Routes>
            <Route path="/session" element={<WorkoutSessionPage />} />
          </Routes>
        </MemoryRouter>
      )
    const lastTime: WorkoutSession = {
      id: 'last',
      title: 'Push',
      startedAt: '2026-12-03T10:00:00Z',
      finishedAt: '2026-12-03T11:00:00Z',
      exercises: [{ exerciseId: 'ex-1', orderIndex: 0, sets: [{ setNumber: 1, weightKg: 82.5, reps: 7, isCompleted: true }] }],
    }
    const startPush = () =>
      useWorkoutSessionStore.getState().startFromRoutine({
        id: 'r',
        name: 'Push',
        exercises: [{ exerciseId: 'ex-1', exerciseName: 'Bench Press', orderIndex: 0, sets: 2, repsMin: 8 }],
      })

    it("shows last time's numbers muted, and keeps the target where there was no set", () => {
      useWorkoutHistoryStore.setState({ sessions: [lastTime] })
      startPush()
      renderPage()
      expect(screen.getByLabelText('Set 1 weight')).toHaveValue(82.5)
      expect(screen.getByLabelText('Set 1 reps')).toHaveValue(7)
      expect(screen.getByTestId('set-row-1')).toHaveAttribute('data-suggested', 'true')
      expect(screen.getByLabelText('Set 2 weight')).toHaveValue(null)
      expect(screen.getByLabelText('Set 2 reps')).toHaveValue(8)
    })

    it('fills in when history arrives after the workout started, but never over what was typed', () => {
      startPush()
      renderPage()
      fireEvent.change(screen.getByLabelText('Set 2 weight'), { target: { value: '60' } })
      act(() => {
        useWorkoutHistoryStore.setState({
          sessions: [{ ...lastTime, exercises: [{ ...lastTime.exercises[0]!, sets: [...lastTime.exercises[0]!.sets, { setNumber: 2, weightKg: 80, reps: 6, isCompleted: true }] }] }],
        })
      })
      expect(screen.getByLabelText('Set 1 weight')).toHaveValue(82.5)
      expect(screen.getByLabelText('Set 2 weight')).toHaveValue(60)
      expect(screen.getByTestId('set-row-2')).not.toHaveAttribute('data-suggested')
    })

    it('confirming a suggested set logs it unchanged', () => {
      useWorkoutHistoryStore.setState({ sessions: [lastTime] })
      startPush()
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: 'Toggle set 1 logged' }))
      const set = useWorkoutSessionStore.getState().activeSession!.exercises[0]!.sets[0]!
      expect(set).toMatchObject({ weightKg: 82.5, reps: 7, isCompleted: true, prefilled: false })
      expect(screen.getByTestId('set-row-1')).not.toHaveAttribute('data-suggested')
    })
  })

  describe('remove and replace (P29.1)', () => {
    const twoExercises = (benchLogged: boolean): WorkoutSession => ({
      ...baseSession,
      exercises: [
        { ...baseSession.exercises[0]!, sets: [{ ...baseSession.exercises[0]!.sets[0]!, isCompleted: benchLogged }] },
        {
          id: 'se-2', sessionId: 'session-123', exerciseId: 'ex-2', exerciseName: 'Barbell Row', orderIndex: 1,
          sets: [{ id: 'set-2', sessionExerciseId: 'se-2', setNumber: 1, weightKg: 60, reps: 10, isCompleted: false }],
        },
      ],
    })
    const renderPage = () =>
      render(
        <MemoryRouter initialEntries={['/session']}>
          <Routes>
            <Route path="/session" element={<WorkoutSessionPage />} />
          </Routes>
        </MemoryRouter>
      )

    it('removes an exercise with nothing logged at once, saying the routine is unchanged', () => {
      useWorkoutSessionStore.setState({ activeSession: twoExercises(false) })
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: 'Options for Barbell Row' }))
      const sheet = screen.getByRole('dialog', { name: 'Barbell Row' })
      expect(sheet).toHaveTextContent('Your routine stays as it is')
      fireEvent.click(within(sheet).getByRole('button', { name: 'Remove from workout' }))
      expect(useWorkoutSessionStore.getState().activeSession!.exercises.map((e) => e.exerciseId)).toEqual(['ex-1'])
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(screen.queryByText('Barbell Row')).not.toBeInTheDocument()
    })

    it('asks before removing an exercise with logged sets, and cancelling keeps it', () => {
      useWorkoutSessionStore.setState({ activeSession: twoExercises(true) })
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: 'Options for Bench Press' }))
      fireEvent.click(screen.getByRole('button', { name: 'Remove from workout' }))
      const confirm = screen.getByRole('dialog', { name: 'Remove Bench Press?' })
      expect(confirm).toHaveTextContent('1 logged set will be lost.')
      fireEvent.click(within(confirm).getByRole('button', { name: 'Cancel' }))
      expect(useWorkoutSessionStore.getState().activeSession!.exercises).toHaveLength(2)
      fireEvent.click(screen.getByRole('button', { name: 'Remove from workout' }))
      fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
      expect(useWorkoutSessionStore.getState().activeSession!.exercises.map((e) => e.exerciseId)).toEqual(['ex-2'])
    })

    it('opens the picker to replace, after confirming when sets are logged', () => {
      useWorkoutSessionStore.setState({ activeSession: twoExercises(true) })
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: 'Options for Barbell Row' }))
      fireEvent.click(screen.getByRole('button', { name: 'Replace exercise' }))
      expect(mockNavigate).toHaveBeenCalledWith('/exercises/pick?mode=session&replace=ex-2')

      fireEvent.click(screen.getByRole('button', { name: 'Options for Bench Press' }))
      fireEvent.click(screen.getByRole('button', { name: 'Replace exercise' }))
      expect(screen.getByRole('dialog', { name: 'Replace Bench Press?' })).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Choose replacement' }))
      expect(mockNavigate).toHaveBeenLastCalledWith('/exercises/pick?mode=session&replace=ex-1')
      expect(useWorkoutSessionStore.getState().activeSession!.exercises).toHaveLength(2)
    })
  })

  describe('last time\'s note (P29.2)', () => {
    const renderPage = () =>
      render(
        <MemoryRouter initialEntries={['/session']}>
          <Routes>
            <Route path="/session" element={<WorkoutSessionPage />} />
          </Routes>
        </MemoryRouter>
      )

    it('shows the newest note on the exercise with its date, including one still in the offline queue', () => {
      useWorkoutSessionStore.setState({ activeSession: baseSession })
      useWorkoutHistoryStore.setState({
        sessions: [
          {
            id: 'old', title: 'Old', startedAt: '2026-12-01T10:00:00Z', finishedAt: '2026-12-01T11:00:00Z',
            exercises: [{ exerciseId: 'ex-1', orderIndex: 0, athleteNotes: 'Seat on 4', sets: [] }],
          },
        ],
      })
      useOfflineQueueStore.setState({
        pendingSessions: [
          {
            id: 'queued', title: 'Queued', startedAt: '2026-12-10T10:00:00Z', finishedAt: '2026-12-10T11:00:00Z',
            exercises: [{ exerciseId: 'ex-1', orderIndex: 0, athleteNotes: 'Grip felt weak', sets: [] }],
          },
        ],
      })
      renderPage()
      const note = screen.getByRole('note', { name: 'Your note from Dec 10, 2026' })
      expect(note).toHaveTextContent('Grip felt weak')
      expect(screen.queryByText('Seat on 4')).not.toBeInTheDocument()
    })

    it('shows nothing for an exercise without a past note', () => {
      useWorkoutSessionStore.setState({ activeSession: baseSession })
      renderPage()
      expect(screen.queryByRole('note', { name: /Your note from/ })).not.toBeInTheDocument()
    })
  })
})
