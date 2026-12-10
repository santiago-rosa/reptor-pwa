import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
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

  it('brackets supersets with A1/A2 labels, for the athlete and the coach alike (P24.2b)', () => {
    const grouped: WorkoutSession = {
      ...session,
      id: 's-2',
      exercises: [
        { id: 'x', exerciseId: 'bench', exerciseName: 'Bench Press', orderIndex: 0, supersetGroup: 1, sets: [] },
        { id: 'y', exerciseId: 'row', exerciseName: 'Barbell Row', orderIndex: 1, supersetGroup: 1, sets: [] },
        { id: 'z', exerciseId: 'curl', exerciseName: 'Curl', orderIndex: 2, sets: [] },
      ],
    }
    render(<SessionDetailView session={grouped} />)
    const group = screen.getByRole('region', { name: 'Superset A' })
    expect(within(group).getAllByTestId('superset-badge').map((b) => b.textContent)).toEqual(['A1', 'A2'])
    expect(within(group).getByText('Barbell Row')).toBeInTheDocument()
    expect(within(group).queryByText('Curl')).not.toBeInTheDocument()
  })

  it("shows the athlete's note on an exercise, and nothing for exercises without one (P24.3)", () => {
    const noted: WorkoutSession = {
      ...session,
      id: 's-3',
      exercises: [
        { id: 'x', exerciseId: 'press', exerciseName: 'Leg Press', orderIndex: 0, athleteNotes: 'Seat on 4\nLeft knee felt off', sets: [] },
        { id: 'y', exerciseId: 'curl', exerciseName: 'Curl', orderIndex: 1, sets: [] },
      ],
    }
    render(<SessionDetailView session={noted} />)
    const notes = screen.getAllByRole('note', { name: 'Athlete note' })
    expect(notes).toHaveLength(1)
    expect(notes[0]).toHaveTextContent('Seat on 4 Left knee felt off')
  })

  it('shows how the workout felt for the athlete and the coach, and nothing when not rated (P24.4)', () => {
    const { unmount } = render(<SessionDetailView session={{ ...session, feeling: 2, feelingNote: 'Slept badly' }} />)
    const felt = screen.getByRole('region', { name: 'How it felt' })
    expect(felt).toHaveTextContent('Bad')
    expect(felt).toHaveTextContent('Slept badly')
    unmount()
    render(<SessionDetailView session={session} />)
    expect(screen.queryByRole('region', { name: 'How it felt' })).not.toBeInTheDocument()
  })
})
