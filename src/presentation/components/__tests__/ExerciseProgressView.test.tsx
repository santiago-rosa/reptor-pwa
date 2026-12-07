import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ExerciseProgressView } from '../ExerciseProgressView'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'

const done = [{ setNumber: 1, weightKg: 50, reps: 8, isCompleted: true }]
const sessions: WorkoutSession[] = [
  {
    id: 's1',
    title: 'Push',
    startedAt: '2026-12-01T10:00:00Z',
    finishedAt: '2026-12-01T11:00:00Z',
    exercises: [
      { exerciseId: 'e1', exerciseName: 'Incline Bench Press', orderIndex: 0, sets: done },
      { exerciseId: 'e2', exerciseName: 'Bench Press', orderIndex: 1, sets: done },
      { exerciseId: 'e3', exerciseName: 'Elevación lateral', orderIndex: 2, sets: done },
      { exerciseId: 'e4', exerciseName: 'Arnold Press', orderIndex: 3, sets: done },
      { exerciseId: 'e5', exerciseName: 'Press', orderIndex: 4, sets: done },
    ],
  },
]

describe('ExerciseProgressView search (P21.5)', () => {
  const pills = () =>
    screen.getAllByRole('button').map((b) => b.textContent).filter((t) => t && !/max|volume/i.test(t))

  it('matches words in any order and without accents', () => {
    render(<ExerciseProgressView sessions={sessions} />)
    const input = screen.getByPlaceholderText('Search exercises...')
    fireEvent.change(input, { target: { value: 'press incline' } })
    expect(pills()).toEqual(['Incline Bench Press'])
    fireEvent.change(input, { target: { value: 'elevacion' } })
    expect(pills()).toEqual(['Elevación lateral'])
  })

  it('puts exact and prefix matches before looser ones (the list is otherwise alphabetical)', () => {
    render(<ExerciseProgressView sessions={sessions} />)
    fireEvent.change(screen.getByPlaceholderText('Search exercises...'), { target: { value: 'press' } })
    expect(pills()).toEqual(['Press', 'Arnold Press', 'Bench Press', 'Incline Bench Press'])
  })
})
