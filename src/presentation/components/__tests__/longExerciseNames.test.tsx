import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SessionExerciseCard } from '../SessionExerciseCard'
import { SelectedExerciseRow } from '../SelectedExerciseRow'
import { ExerciseListItem } from '../ExerciseListItem'
import { RoutineCard } from '../RoutineCard'
import { SessionDetailView } from '../SessionDetailView'

// P21.4: jsdom can't measure layout, so these check the contract instead: the full
// name is rendered and its element wraps (break-words) rather than clipping (truncate).
const LONG = 'Extensión de tríceps con rodamiento (Rolling) con mancuernas'
const LONG_ES = 'Elevaciones laterales completas sobre la cabeza (Lu raises)'

function expectWraps(el: HTMLElement) {
  expect(el).toHaveTextContent(LONG)
  expect(el).not.toHaveClass('truncate')
  expect(el).toHaveClass('break-words')
}

const set = { setNumber: 1, weightKg: 20, reps: 10, isCompleted: true }

describe('long exercise names are readable (P21.4)', () => {
  it('wraps the full name in the live session card', () => {
    render(
      <SessionExerciseCard
        exercise={{ exerciseId: 'e1', exerciseName: LONG, orderIndex: 0, sets: [set] }}
        onUpdateSet={vi.fn()}
        onToggleSetLogged={vi.fn()}
        onAddSet={vi.fn()}
        onRemoveLastSet={vi.fn()}
      />
    )
    expectWraps(screen.getByRole('heading', { name: LONG }))
  })

  it('wraps the full name in the routine builder row', () => {
    render(
      <SelectedExerciseRow
        exercise={{ exerciseId: 'e1', exerciseName: LONG, order: 0, sets: 3, repsMin: 8, repsMax: 12 }}
        onUpdateSets={vi.fn()}
        onUpdateReps={vi.fn()}
        onUpdateNotes={vi.fn()}
        onRemove={vi.fn()}
      />
    )
    expectWraps(screen.getByRole('heading', { name: LONG }))
  })

  it('wraps both names in the exercise picker', () => {
    render(
      <ExerciseListItem
        exercise={{ id: 'e1', name: LONG, nameEs: LONG_ES, muscleGroups: ['triceps'], equipment: 'dumbbell' }}
        isSelected={false}
        isAlreadyAdded={false}
        onToggle={vi.fn()}
      />
    )
    expectWraps(screen.getByText(LONG))
    const es = screen.getByText(LONG_ES)
    expect(es).not.toHaveClass('truncate')
    expect(es).toHaveClass('break-words')
  })

  it('wraps the full name in a logged session breakdown', () => {
    render(
      <SessionDetailView
        session={{
          id: 's1',
          title: 'Arms',
          startedAt: '2026-12-01T10:00:00Z',
          finishedAt: '2026-12-01T11:00:00Z',
          exercises: [{ exerciseId: 'e1', exerciseName: LONG, orderIndex: 0, sets: [set] }],
        }}
      />
    )
    expectWraps(screen.getByRole('heading', { name: LONG }))
  })

  it('lets the routine card preview run to two lines instead of one', () => {
    render(
      <RoutineCard
        routine={{
          id: 'r1',
          name: 'Arms',
          exercises: [
            { exerciseId: 'e1', exerciseName: LONG, orderIndex: 0, sets: 3, repsMin: 10 },
            { exerciseId: 'e2', exerciseName: LONG_ES, orderIndex: 1, sets: 3, repsMin: 10 },
          ],
        }}
      />
    )
    const preview = screen.getByText(`${LONG}, ${LONG_ES}`)
    expect(preview).not.toHaveClass('truncate')
    expect(preview).toHaveClass('line-clamp-2')
  })
})
