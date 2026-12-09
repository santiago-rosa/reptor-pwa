import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ExerciseReorderList } from '../ExerciseReorderList'

describe('ExerciseReorderList (P24.2c)', () => {
  const items = [
    { id: 'a', name: 'Bench Press', supersetGroup: 1 },
    { id: 'b', name: 'Barbell Row', supersetGroup: 1 },
    { id: 'c', name: 'Curl', supersetGroup: null },
  ]

  it('shows compact rows with drag handles and superset labels, and moves with the arrows', () => {
    const onMove = vi.fn()
    const onDone = vi.fn()
    render(<ExerciseReorderList items={items} onMove={onMove} onDone={onDone} />)

    expect(screen.getAllByTestId('reorder-row').map((r) => r.textContent?.replace(/[↑↓]/g, ''))).toEqual(['A1Bench Press', 'A2Barbell Row', 'Curl'])
    expect(screen.getByRole('button', { name: 'Drag Curl' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Move Bench Press up' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Move Curl down' })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Move Curl up' }))
    expect(onMove).toHaveBeenCalledWith(2, 1)
    fireEvent.click(screen.getByRole('button', { name: 'Move Bench Press down' }))
    expect(onMove).toHaveBeenCalledWith(0, 1)

    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(onDone).toHaveBeenCalled()
  })
})
