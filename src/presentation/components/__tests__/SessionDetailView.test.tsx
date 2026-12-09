import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SessionDetailView } from '../SessionDetailView'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'

describe('SessionDetailView set types (P24.1)', () => {
  const session: WorkoutSession = {
    id: 's-1',
    title: 'Squat Day',
    startedAt: '2026-11-20T10:00:00Z',
    finishedAt: '2026-11-20T11:00:00Z',
    exercises: [{
      id: 'se-1',
      exerciseId: 'ex-squat',
      exerciseName: 'Squat',
      orderIndex: 0,
      sets: [
        { id: 'a', setNumber: 1, weightKg: 60, reps: 10, isCompleted: true, setType: 'warmup' },
        { id: 'b', setNumber: 2, weightKg: 100, reps: 5, isCompleted: true },
        { id: 'c', setNumber: 3, weightKg: 100, reps: 3, isCompleted: true, setType: 'failure' },
        { id: 'd', setNumber: 4, weightKg: 70, reps: 8, isCompleted: true, setType: 'drop' },
      ],
    }],
  }

  it('labels warm-up, failure and drop sets, and leaves normal sets unmarked', () => {
    render(<SessionDetailView session={session} />)
    expect(screen.getByTestId('set-type-1')).toHaveTextContent('W Warm-up')
    expect(screen.queryByTestId('set-type-2')).not.toBeInTheDocument()
    expect(screen.getByTestId('set-type-3')).toHaveTextContent('F Failure')
    expect(screen.getByTestId('set-type-4')).toHaveTextContent('D Drop set')
  })

  it("leaves the warm-up out of the session and exercise volume", () => {
    render(<SessionDetailView session={session} />)
    // 100×5 + 100×3 + 70×8 = 1360, shown in the summary and on the exercise
    expect(screen.getAllByText('1,360 kg')).toHaveLength(2)
  })
})
