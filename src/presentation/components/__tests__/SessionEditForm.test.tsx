import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { SessionEditForm } from '../SessionEditForm'
import { EditedMarker } from '../EditedMarker'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'

const session: WorkoutSession = {
  id: 's-1',
  title: 'Leg day',
  startedAt: '2026-12-01T10:00:00Z',
  finishedAt: '2026-12-01T11:00:00Z',
  exercises: [
    {
      id: 'se-a', exerciseId: 'squat', exerciseName: 'Squat', orderIndex: 0, supersetGroup: 1,
      sets: [
        { id: 'a1', setNumber: 1, weightKg: 100, reps: 5, isCompleted: true },
        { id: 'a2', setNumber: 2, weightKg: 100, reps: 5, isCompleted: true },
      ],
    },
    { id: 'se-b', exerciseId: 'curl', exerciseName: 'Curl', orderIndex: 1, supersetGroup: 1, sets: [{ id: 'b1', setNumber: 1, weightKg: 10, reps: 12, isCompleted: false }] },
  ],
}

describe('SessionEditForm (P24.5)', () => {
  it('edits the title, sets, notes and rating, then saves the whole draft', () => {
    const onSave = vi.fn()
    render(<SessionEditForm session={session} isSaving={false} error={null} onSave={onSave} onCancel={vi.fn()} />)

    fireEvent.change(screen.getByLabelText('Workout name'), { target: { value: 'Heavy legs' } })
    const squat = screen.getByText('Squat').closest('div.rounded-2xl') as HTMLElement
    fireEvent.change(within(squat).getByLabelText('Set 1 weight'), { target: { value: '102.5' } })
    fireEvent.click(within(squat).getByRole('button', { name: /remove last set/i }))
    const curl = screen.getByText('Curl').closest('div.rounded-2xl') as HTMLElement
    fireEvent.click(within(curl).getByLabelText('Toggle set 1 logged'))
    fireEvent.click(within(curl).getByRole('button', { name: /add set/i }))
    fireEvent.click(within(curl).getByRole('button', { name: /add note/i }))
    fireEvent.change(within(curl).getByRole('textbox'), { target: { value: 'Elbow ok' } })
    fireEvent.click(screen.getByRole('radio', { name: 'Great' }))
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }))

    const saved = onSave.mock.calls[0]![0] as WorkoutSession
    expect(saved.title).toBe('Heavy legs')
    expect(saved.feeling).toBe(5)
    expect(saved.exercises[0]!.sets).toEqual([{ id: 'a1', setNumber: 1, weightKg: 102.5, reps: 5, isCompleted: true }])
    expect(saved.exercises[1]!.sets.map((s) => [s.isCompleted, s.weightKg])).toEqual([[true, 10], [false, 10]])
    expect(saved.exercises[1]!.athleteNotes).toBe('Elbow ok')
  })

  it('keeps supersets labelled while editing', () => {
    render(<SessionEditForm session={session} isSaving={false} error={null} onSave={vi.fn()} onCancel={vi.fn()} />)
    expect(screen.getByText('A1')).toBeInTheDocument()
    expect(screen.getByText('A2')).toBeInTheDocument()
  })

  it('cancels without saving, shows the error, and locks the buttons while saving', () => {
    const onCancel = vi.fn()
    const onSave = vi.fn()
    const { rerender } = render(<SessionEditForm session={session} isSaving={false} error="Workout not found" onSave={onSave} onCancel={onCancel} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Workout not found')
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }))
    expect(onCancel).toHaveBeenCalled()
    expect(onSave).not.toHaveBeenCalled()
    rerender(<SessionEditForm session={session} isSaving error={null} onSave={onSave} onCancel={onCancel} />)
    expect(screen.getByRole('button', { name: /saving/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /cancel/i })).toBeDisabled()
  })
})

describe('EditedMarker (P24.5)', () => {
  it('says nothing for an unedited workout, "Edited" otherwise, and "after review" when the coach had reviewed it', () => {
    const { container, rerender } = render(<EditedMarker session={{}} />)
    expect(container).toBeEmptyDOMElement()
    rerender(<EditedMarker session={{ editedAt: '2026-12-02T09:00:00Z' }} />)
    expect(screen.getByText(/^Edited ·/)).toBeInTheDocument()
    rerender(<EditedMarker session={{ editedAt: '2026-12-02T09:00:00Z', reviewedAt: '2026-12-01T20:00:00Z' }} />)
    expect(screen.getByText(/^Edited after review ·/)).toBeInTheDocument()
    rerender(<EditedMarker session={{ editedAt: '2026-12-02T09:00:00Z', reviewedAt: '2026-12-03T08:00:00Z' }} />)
    expect(screen.getByText(/^Edited ·/)).toBeInTheDocument()
  })
})
