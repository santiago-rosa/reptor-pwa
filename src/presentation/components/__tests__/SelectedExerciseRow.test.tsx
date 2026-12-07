import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { SelectedExerciseRow } from '../SelectedExerciseRow'
import type { DraftExercise } from '../../stores/routineDraftStore'

const exercise: DraftExercise = { exerciseId: 'e-1', exerciseName: 'Bench Press', order: 0, sets: 3, repsMin: 8, repsMax: 12 }

describe('SelectedExerciseRow', () => {
  it('selects the whole reps value on focus in the routine builder (P21.2)', () => {
    const select = vi.spyOn(HTMLInputElement.prototype, 'select')
    render(<SelectedExerciseRow exercise={exercise} onUpdateSets={vi.fn()} onUpdateReps={vi.fn()} onUpdateNotes={vi.fn()} onRemove={vi.fn()} />)
    const min = screen.getByLabelText('Minimum reps')
    const max = screen.getByLabelText('Maximum reps')
    min.focus()
    max.focus()
    expect(select.mock.contexts).toEqual(expect.arrayContaining([min, max]))
    select.mockRestore()
  })

  describe('coaching cue (P20.1)', () => {
    it('keeps the cue box folded until asked, then reports what is typed', () => {
      const onUpdateNotes = vi.fn()
      render(<SelectedExerciseRow exercise={exercise} onUpdateSets={vi.fn()} onUpdateReps={vi.fn()} onUpdateNotes={onUpdateNotes} onRemove={vi.fn()} />)
      expect(screen.queryByLabelText('Notes for Bench Press')).not.toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: '+ Add note' }))
      fireEvent.change(screen.getByLabelText('Notes for Bench Press'), { target: { value: 'Elbows tucked' } })
      expect(onUpdateNotes).toHaveBeenCalledWith('Elbows tucked')
    })

    it('shows an existing cue straight away, capped at 2000 characters', () => {
      render(<SelectedExerciseRow exercise={{ ...exercise, notes: 'Pause at the bottom' }} onUpdateSets={vi.fn()} onUpdateReps={vi.fn()} onUpdateNotes={vi.fn()} onRemove={vi.fn()} />)
      const box = screen.getByLabelText('Notes for Bench Press')
      expect(box).toHaveValue('Pause at the bottom')
      expect(box).toHaveAttribute('maxLength', '2000')
    })
  })
})
