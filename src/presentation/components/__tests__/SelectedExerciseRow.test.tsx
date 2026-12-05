import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SelectedExerciseRow } from '../SelectedExerciseRow'
import type { DraftExercise } from '../../stores/routineDraftStore'

const exercise: DraftExercise = { exerciseId: 'e-1', exerciseName: 'Bench Press', order: 0, sets: 3, repsMin: 8, repsMax: 12 }

describe('SelectedExerciseRow', () => {
  it('selects the whole reps value on focus in the routine builder (P21.2)', () => {
    const select = vi.spyOn(HTMLInputElement.prototype, 'select')
    render(<SelectedExerciseRow exercise={exercise} onUpdateSets={vi.fn()} onUpdateReps={vi.fn()} onRemove={vi.fn()} />)
    const min = screen.getByLabelText('Minimum reps')
    const max = screen.getByLabelText('Maximum reps')
    min.focus()
    max.focus()
    expect(select.mock.contexts).toEqual(expect.arrayContaining([min, max]))
    select.mockRestore()
  })
})
