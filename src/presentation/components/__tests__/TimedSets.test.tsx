import { describe, it, expect, vi, afterEach } from 'vitest'
import { act, render, screen, fireEvent } from '@testing-library/react'
import { SetTimer } from '../SetTimer'
import { SessionExerciseCard } from '../SessionExerciseCard'
import { SessionDetailView } from '../SessionDetailView'
import { SelectedExerciseRow } from '../SelectedExerciseRow'
import { ExerciseProgressView } from '../ExerciseProgressView'
import { formatPreviousSetHint } from '@/presentation/utils/previousPerformance'
import { getExerciseProgressData } from '@/presentation/utils/exerciseProgress'
import { formatTarget } from '@/presentation/utils/formatReps'
import { draftExercisesToInput, useRoutineDraftStore } from '@/presentation/stores/routineDraftStore'
import type { SessionExercise, WorkoutSession } from '@/domain/entities/WorkoutSession'

/** P27.3: timed sets across the workout card, the timer, history, the builder and progress */

afterEach(() => {
  vi.useRealTimers()
})

describe('SetTimer', () => {
  it('counts down, then fills the full time and vibrates', () => {
    vi.useFakeTimers()
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })
    const onDone = vi.fn()
    render(<SetTimer setNumber={1} seconds={30} onDone={onDone} />)

    fireEvent.click(screen.getByRole('button', { name: 'Start a 30 s timer for set 1' }))
    act(() => vi.advanceTimersByTime(10_000))
    expect(screen.getByRole('timer', { name: 'Set 1 time left' })).toHaveTextContent('20 s')
    act(() => vi.advanceTimersByTime(20_500))
    expect(onDone).toHaveBeenCalledWith(30)
    expect(vibrate).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Start a 30 s timer for set 1' })).toBeInTheDocument()
  })

  it('fills the time so far when stopped early', () => {
    vi.useFakeTimers()
    const onDone = vi.fn()
    render(<SetTimer setNumber={2} seconds={60} onDone={onDone} />)
    fireEvent.click(screen.getByRole('button', { name: 'Start a 1:00 timer for set 2' }))
    act(() => vi.advanceTimersByTime(42_100))
    fireEvent.click(screen.getByRole('button', { name: 'Stop the timer for set 2' }))
    expect(onDone).toHaveBeenCalledWith(42)
  })
})

describe('SessionExerciseCard with a timed exercise', () => {
  const plank: SessionExercise = {
    id: 'se',
    exerciseId: 'plank',
    exerciseName: 'Plank',
    orderIndex: 0,
    targetSeconds: 45,
    sets: [{ id: 's1', setNumber: 1, weightKg: 0, reps: 0, durationSeconds: 45, isCompleted: false }],
  }
  const props = { onToggleSetLogged: vi.fn(), onAddSet: vi.fn(), onRemoveLastSet: vi.fn() }

  it('shows the target in seconds and takes the seconds done instead of reps', () => {
    const onUpdateSet = vi.fn()
    render(<SessionExerciseCard exercise={plank} onUpdateSet={onUpdateSet} {...props} />)
    expect(screen.getByText('Target: 45 s')).toBeInTheDocument()
    expect(screen.getByText('Sec')).toBeInTheDocument()
    expect(screen.queryByLabelText('Set 1 reps')).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Set 1 seconds'), { target: { value: '50' } })
    expect(onUpdateSet).toHaveBeenCalledWith(1, { durationSeconds: 50 })
    expect(screen.getByRole('button', { name: 'Start a 45 s timer for set 1' })).toBeInTheDocument()
    // A routine's timed exercise can't be switched back to reps mid-workout
    expect(screen.queryByRole('button', { name: /Switch to/ })).not.toBeInTheDocument()
  })

  it('lets an ad-hoc exercise switch between reps and time', () => {
    const onSetTimed = vi.fn()
    const adHoc: SessionExercise = { ...plank, targetSeconds: null, sets: [{ id: 's1', setNumber: 1, weightKg: 0, reps: 10, isCompleted: false }] }
    render(<SessionExerciseCard exercise={adHoc} onUpdateSet={vi.fn()} onSetTimed={onSetTimed} {...props} />)
    fireEvent.click(screen.getByRole('button', { name: 'Switch to time' }))
    expect(onSetTimed).toHaveBeenCalledWith(true)
  })

  it('shows the previous timed set as a hint', () => {
    expect(formatPreviousSetHint({ setNumber: 1, weightKg: 0, reps: 0, durationSeconds: 40, isCompleted: true })).toBe('40 s')
    expect(formatPreviousSetHint({ setNumber: 1, weightKg: 10, reps: 0, durationSeconds: 75, isCompleted: true, rpe: 8 })).toBe('10kg · 1:15 @ RPE 8')
  })
})

describe('history with timed sets', () => {
  const session: WorkoutSession = {
    id: 'w',
    title: 'Core',
    startedAt: '2026-12-01T10:00:00Z',
    finishedAt: '2026-12-01T10:30:00Z',
    exercises: [
      {
        id: 'se',
        exerciseId: 'plank',
        exerciseName: 'Plank',
        orderIndex: 0,
        sets: [
          { id: 'a', setNumber: 1, weightKg: 10, reps: 0, durationSeconds: 45, isCompleted: true },
          { id: 'b', setNumber: 2, weightKg: 10, reps: 0, durationSeconds: 90, isCompleted: true },
        ],
      },
    ],
  }

  it('shows the seconds of each set and adds no volume, for the athlete and the coach alike', () => {
    render(<SessionDetailView session={session} />)
    expect(screen.getByText('Time')).toBeInTheDocument()
    expect(screen.getByText('45 s')).toBeInTheDocument()
    expect(screen.getByText('1:30')).toBeInTheDocument()
    expect(screen.queryByText('900 kg')).not.toBeInTheDocument()
  })

  it('charts the longest time for a timed exercise', () => {
    expect(getExerciseProgressData([session], 'plank')).toEqual([
      { date: '2026-12-01T10:00:00Z', maxWeight: 10, totalVolume: 0, maxDuration: 90 },
    ])
    render(<ExerciseProgressView sessions={[session]} />)
    fireEvent.click(screen.getByRole('button', { name: 'Plank' }))
    expect(screen.getByRole('button', { name: 'Longest Time' })).toHaveClass('bg-blue-600')
    expect(screen.queryByRole('button', { name: 'Total Volume' })).not.toBeInTheDocument()
  })
})

describe('building a timed routine exercise', () => {
  const draft = { exerciseId: 'plank', exerciseName: 'Plank', order: 0, sets: 3, repsMin: 8, repsMax: 12 }
  const rowProps = { onUpdateSets: vi.fn(), onUpdateReps: vi.fn(), onUpdateNotes: vi.fn(), onRemove: vi.fn() }

  it('switches an exercise to time and edits its seconds', () => {
    const onUpdateTarget = vi.fn()
    const { rerender } = render(<SelectedExerciseRow exercise={draft} onUpdateTarget={onUpdateTarget} {...rowProps} />)
    fireEvent.click(screen.getByRole('button', { name: 'Time' }))
    expect(onUpdateTarget).toHaveBeenCalledWith(30)

    rerender(<SelectedExerciseRow exercise={{ ...draft, targetSeconds: 30 }} onUpdateTarget={onUpdateTarget} {...rowProps} />)
    expect(screen.queryByLabelText('Reps')).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Seconds'), { target: { value: '60' } })
    expect(onUpdateTarget).toHaveBeenLastCalledWith(60)
    fireEvent.click(screen.getByRole('button', { name: 'Reps' }))
    expect(onUpdateTarget).toHaveBeenLastCalledWith(null)
  })

  it('loads a timed routine into the draft and saves its target', () => {
    useRoutineDraftStore.getState().loadFromRoutine({
      id: 'r',
      name: 'Core',
      exercises: [{ exerciseId: 'plank', exerciseName: 'Plank', orderIndex: 0, sets: 3, repsMin: 1, targetSeconds: 45 }],
    })
    const [loaded] = useRoutineDraftStore.getState().exercises
    // The placeholder reps aren't offered if the coach switches it back to reps
    expect(loaded).toMatchObject({ targetSeconds: 45, repsMin: 8, repsMax: 12 })
    expect(draftExercisesToInput([loaded!])[0]).toMatchObject({ targetSeconds: 45 })
    useRoutineDraftStore.getState().reset()
  })

  it('formats a target as reps or time', () => {
    expect(formatTarget(8, 12)).toBe('8–12 reps')
    expect(formatTarget(1, null, 45)).toBe('45 s')
  })
})
