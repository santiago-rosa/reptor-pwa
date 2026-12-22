import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ExerciseListItem } from '../ExerciseListItem'
import { SessionExerciseCard } from '../SessionExerciseCard'
import type { Exercise } from '@/domain/entities/Exercise'
import type { SessionExercise } from '@/domain/entities/WorkoutSession'

// Network-free: jsdom never downloads images; load and error are fired by hand
const SQUAT_ID = '00000000-0000-4000-8000-000000000304'

const exercise = (id: string, name: string): Exercise =>
  ({ id, name, nameEn: name, nameEs: null, muscleGroups: ['quadriceps'], equipment: 'barbell' }) as unknown as Exercise

const sessionExercise = (exerciseId: string): SessionExercise => ({
  id: 'se-1',
  sessionId: 's-1',
  exerciseId,
  exerciseName: 'Barbell Back Squat (High Bar)',
  orderIndex: 0,
  sets: [{ id: 'set-1', sessionExerciseId: 'se-1', setNumber: 1, weightKg: 0, reps: 0, isCompleted: false }],
})

describe('exercise demonstrations (P26.2)', () => {
  it('in the picker, watching a demo opens it without selecting the exercise', () => {
    const onToggle = vi.fn()
    render(
      <ExerciseListItem
        exercise={exercise(SQUAT_ID, 'Barbell Back Squat (High Bar)')}
        isSelected={false}
        isAlreadyAdded={false}
        onToggle={onToggle}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: 'Watch how to do Barbell Back Squat (High Bar)' }))

    const dialog = screen.getByRole('dialog', { name: 'How to do Barbell Back Squat (High Bar)' })
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus()
    fireEvent.keyDown(screen.getByRole('button', { name: 'Close' }), { key: 'Enter' })
    const img = screen.getByAltText('Animated demonstration of Barbell Back Squat (High Bar)')
    expect(img).toHaveAttribute('src', expect.stringMatching(/^https:\/\/media\.reptor\.app\/demos\/v\d+\/back-squat\.webp$/))
    expect(screen.getByRole('status', { name: 'Loading demonstration' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(dialog).not.toBeInTheDocument()
    expect(onToggle).not.toHaveBeenCalled()
  })

  it('offers the demo even for an exercise already in the workout', () => {
    render(
      <ExerciseListItem exercise={exercise(SQUAT_ID, 'Squat')} isSelected={false} isAlreadyAdded onToggle={vi.fn()} />
    )
    fireEvent.click(screen.getByRole('button', { name: 'Watch how to do Squat' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('shows no button for an exercise without a demo', () => {
    render(
      <ExerciseListItem exercise={exercise('custom-1', 'My Landmine Press')} isSelected={false} isAlreadyAdded={false} onToggle={vi.fn()} />
    )
    expect(screen.queryByRole('button', { name: /Watch how to do/ })).not.toBeInTheDocument()
  })

  it('mid-workout, the card opens the demo; a failed load says so instead of breaking', () => {
    render(
      <SessionExerciseCard
        exercise={sessionExercise(SQUAT_ID)}
        onUpdateSet={vi.fn()}
        onToggleSetLogged={vi.fn()}
        onAddSet={vi.fn()}
        onRemoveLastSet={vi.fn()}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: 'Watch how to do Barbell Back Squat (High Bar)' }))
    fireEvent.error(screen.getByAltText('Animated demonstration of Barbell Back Squat (High Bar)'))
    expect(screen.getByRole('alert')).toHaveTextContent("couldn't load")
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('offline, a demo that was never cached explains why it is missing', () => {
    const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    render(
      <SessionExerciseCard
        exercise={sessionExercise(SQUAT_ID)}
        onUpdateSet={vi.fn()}
        onToggleSetLogged={vi.fn()}
        onAddSet={vi.fn()}
        onRemoveLastSet={vi.fn()}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: /Watch how to do/ }))
    fireEvent.error(screen.getByRole('img'))
    expect(screen.getByRole('alert')).toHaveTextContent("You're offline")
    onLine.mockRestore()
  })

  it('a loaded demo replaces the spinner, and Escape closes it', () => {
    render(
      <SessionExerciseCard
        exercise={sessionExercise(SQUAT_ID)}
        onUpdateSet={vi.fn()}
        onToggleSetLogged={vi.fn()}
        onAddSet={vi.fn()}
        onRemoveLastSet={vi.fn()}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: /Watch how to do/ }))
    fireEvent.load(screen.getByRole('img'))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('the workout card shows no button for an exercise without a demo', () => {
    render(
      <SessionExerciseCard
        exercise={sessionExercise('ex-without-demo')}
        onUpdateSet={vi.fn()}
        onToggleSetLogged={vi.fn()}
        onAddSet={vi.fn()}
        onRemoveLastSet={vi.fn()}
      />
    )
    expect(screen.queryByRole('button', { name: /Watch how to do/ })).not.toBeInTheDocument()
  })
})
