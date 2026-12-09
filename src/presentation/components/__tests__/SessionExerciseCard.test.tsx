import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { SessionExerciseCard } from '../SessionExerciseCard'
import type { SessionExercise } from '@/domain/entities/WorkoutSession'

describe('SessionExerciseCard', () => {
  const baseExercise: SessionExercise = {
    id: 'se-1',
    sessionId: 'session-1',
    exerciseId: 'ex-1',
    exerciseName: 'Barbell Bench Press',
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
      {
        id: 'set-2',
        sessionExerciseId: 'se-1',
        setNumber: 2,
        weightKg: 80,
        reps: 8,
        isCompleted: false,
      },
    ],
  }

  it('renders exercise title, sets summary, column headers, and rows', () => {
    render(
      <SessionExerciseCard
        exercise={baseExercise}
        onUpdateSet={vi.fn()}
        onToggleSetLogged={vi.fn()}
        onAddSet={vi.fn()}
        onRemoveLastSet={vi.fn()}
      />
    )

    expect(screen.getByText('Barbell Bench Press')).toBeInTheDocument()
    expect(screen.getByText('1 / 2 completed')).toBeInTheDocument()
    expect(screen.getByText('Set')).toBeInTheDocument()
    expect(screen.getByText('Kg')).toBeInTheDocument()
    expect(screen.getByText('Reps')).toBeInTheDocument()
    expect(screen.getByText('RPE')).toBeInTheDocument()
    expect(screen.getByTestId('set-row-1')).toBeInTheDocument()
    expect(screen.getByTestId('set-row-2')).toBeInTheDocument()
  })

  it('clicking Add Set triggers onAddSet', () => {
    const mockAddSet = vi.fn()
    render(
      <SessionExerciseCard
        exercise={baseExercise}
        onUpdateSet={vi.fn()}
        onToggleSetLogged={vi.fn()}
        onAddSet={mockAddSet}
        onRemoveLastSet={vi.fn()}
      />
    )

    const addSetBtn = screen.getByRole('button', { name: /add set/i })
    fireEvent.click(addSetBtn)

    expect(mockAddSet).toHaveBeenCalled()
  })

  it('clicking Remove last set triggers onRemoveLastSet', () => {
    const mockRemoveLastSet = vi.fn()
    render(
      <SessionExerciseCard
        exercise={baseExercise}
        onUpdateSet={vi.fn()}
        onToggleSetLogged={vi.fn()}
        onAddSet={vi.fn()}
        onRemoveLastSet={mockRemoveLastSet}
      />
    )

    const removeBtn = screen.getByRole('button', { name: /remove last set/i })
    fireEvent.click(removeBtn)

    expect(mockRemoveLastSet).toHaveBeenCalled()
  })

  it('hides Remove last set button when only 1 set exists', () => {
    const singleSetExercise: SessionExercise = {
      ...baseExercise,
      sets: [baseExercise.sets[0]!],
    }

    render(
      <SessionExerciseCard
        exercise={singleSetExercise}
        onUpdateSet={vi.fn()}
        onToggleSetLogged={vi.fn()}
        onAddSet={vi.fn()}
        onRemoveLastSet={vi.fn()}
      />
    )

    expect(screen.queryByRole('button', { name: /remove last set/i })).not.toBeInTheDocument()
  })
})

describe('SessionExerciseCard coaching cue (P20.1)', () => {
  const exercise: SessionExercise = { exerciseId: 'ex-1', exerciseName: 'Squat', orderIndex: 0, sets: [] }
  const props = { onUpdateSet: vi.fn(), onToggleSetLogged: vi.fn(), onAddSet: vi.fn(), onRemoveLastSet: vi.fn() }

  it("shows the routine's cue for the exercise while logging", () => {
    render(<SessionExerciseCard exercise={{ ...exercise, routineNotes: 'Pause 2 s at the bottom' }} {...props} />)
    expect(screen.getByRole('note', { name: 'Coaching cue' })).toHaveTextContent('Pause 2 s at the bottom')
  })

  it('shows nothing extra without a cue', () => {
    render(<SessionExerciseCard exercise={exercise} {...props} />)
    expect(screen.queryByRole('note')).not.toBeInTheDocument()
  })
})

const notedExercise: SessionExercise = {
  id: 'se-1',
  exerciseId: 'ex-press',
  exerciseName: 'Leg Press',
  orderIndex: 0,
  sets: [{ id: 's1', setNumber: 1, weightKg: 100, reps: 10, isCompleted: false }],
}
const noteHandlers = { onUpdateSet: vi.fn(), onToggleSetLogged: vi.fn(), onAddSet: vi.fn(), onRemoveLastSet: vi.fn() }

describe('SessionExerciseCard athlete note (P24.3)', () => {
  it('keeps the note folded until asked, then edits it', () => {
    const onUpdateNotes = vi.fn()
    render(<SessionExerciseCard exercise={notedExercise} {...noteHandlers} onUpdateNotes={onUpdateNotes} />)
    expect(screen.queryByLabelText('Your note on Leg Press')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '+ Add note' }))
    fireEvent.change(screen.getByLabelText('Your note on Leg Press'), { target: { value: 'Seat on 4' } })
    expect(onUpdateNotes).toHaveBeenCalledWith('Seat on 4')
    expect(screen.getByLabelText('Your note on Leg Press')).toHaveAttribute('maxlength', '2000')
  })

  it('opens with an existing note, and has no note field without a handler', () => {
    const { unmount } = render(<SessionExerciseCard exercise={{ ...notedExercise, athleteNotes: 'Seat on 4' }} {...noteHandlers} onUpdateNotes={vi.fn()} />)
    expect(screen.getByLabelText('Your note on Leg Press')).toHaveValue('Seat on 4')
    unmount()

    render(<SessionExerciseCard exercise={notedExercise} {...noteHandlers} />)
    expect(screen.queryByRole('button', { name: '+ Add note' })).not.toBeInTheDocument()
  })
})
