import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { SessionSetRow } from '../SessionSetRow'
import type { SessionSet } from '@/domain/entities/WorkoutSession'
import { rpeBadgeColor } from '../../utils/rpe'

describe('SessionSetRow', () => {
  const baseSet: SessionSet = {
    id: 'set-1',
    sessionExerciseId: 'se-1',
    setNumber: 1,
    weightKg: 60,
    reps: 10,
    isCompleted: false,
  }

  it('renders set number, weight, reps, and toggle button', () => {
    render(
      <SessionSetRow
        set={baseSet}
        onUpdate={vi.fn()}
        onToggleLogged={vi.fn()}
      />
    )

    expect(screen.getByText('1')).toBeInTheDocument()
    expect(screen.getByLabelText(/set 1 weight/i)).toHaveValue(60)
    expect(screen.getByLabelText(/set 1 reps/i)).toHaveValue(10)
  })

  it('picks a set type from the set number and shows W / F / D (P24.1)', () => {
    const mockUpdate = vi.fn()
    const { rerender } = render(<SessionSetRow set={baseSet} onUpdate={mockUpdate} onToggleLogged={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: /set 1 type: normal/i }))
    const dialog = screen.getByRole('dialog', { name: /select type for set 1/i })
    expect(dialog).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /warm-up/i }))
    expect(mockUpdate).toHaveBeenCalledWith({ setType: 'warmup' })
    expect(screen.queryByRole('dialog', { name: /select type for set 1/i })).not.toBeInTheDocument()

    rerender(<SessionSetRow set={{ ...baseSet, setType: 'warmup' }} onUpdate={mockUpdate} onToggleLogged={vi.fn()} />)
    expect(screen.getByRole('button', { name: /set 1 type: warm-up/i })).toHaveTextContent('W')

    rerender(<SessionSetRow set={{ ...baseSet, setType: 'drop' }} onUpdate={mockUpdate} onToggleLogged={vi.fn()} />)
    expect(screen.getByRole('button', { name: /set 1 type: drop set/i })).toHaveTextContent('D')
  })

  it('triggers onUpdate when weight changes', () => {
    const mockUpdate = vi.fn()
    render(
      <SessionSetRow
        set={baseSet}
        onUpdate={mockUpdate}
        onToggleLogged={vi.fn()}
      />
    )

    const weightInput = screen.getByLabelText(/set 1 weight/i)
    fireEvent.change(weightInput, { target: { value: '65' } })

    expect(mockUpdate).toHaveBeenCalledWith({ weightKg: 65 })
  })

  it('triggers onUpdate when reps changes', () => {
    const mockUpdate = vi.fn()
    render(
      <SessionSetRow
        set={baseSet}
        onUpdate={mockUpdate}
        onToggleLogged={vi.fn()}
      />
    )

    const repsInput = screen.getByLabelText(/set 1 reps/i)
    fireEvent.change(repsInput, { target: { value: '12' } })

    expect(mockUpdate).toHaveBeenCalledWith({ reps: 12 })
  })

  it('triggers onToggleLogged when checkmark is clicked', () => {
    const mockToggle = vi.fn()
    render(
      <SessionSetRow
        set={baseSet}
        onUpdate={vi.fn()}
        onToggleLogged={mockToggle}
      />
    )

    const checkBtn = screen.getByRole('button', { name: /toggle set 1 logged/i })
    fireEvent.click(checkBtn)

    expect(mockToggle).toHaveBeenCalled()
  })

  it('shows green background styling when isCompleted is true', () => {
    const completedSet: SessionSet = { ...baseSet, isCompleted: true }
    render(
      <SessionSetRow
        set={completedSet}
        onUpdate={vi.fn()}
        onToggleLogged={vi.fn()}
      />
    )

    const row = screen.getByTestId('set-row-1')
    expect(row).toHaveClass('bg-emerald-950/30')

    const checkBtn = screen.getByRole('button', { name: /toggle set 1 logged/i })
    expect(checkBtn).toHaveClass('bg-emerald-500')
  })

  it('opens RPE picker with effort descriptions and updates RPE on selection', () => {
    const mockUpdate = vi.fn()
    render(
      <SessionSetRow
        set={baseSet}
        onUpdate={mockUpdate}
        onToggleLogged={vi.fn()}
      />
    )

    const rpeBtn = screen.getByRole('button', { name: /set 1 rpe/i })
    fireEvent.click(rpeBtn)

    expect(screen.getByText(/max effort \/ 0 rir/i)).toBeInTheDocument()
    expect(screen.getByText(/2 reps left in the tank/i)).toBeInTheDocument()

    fireEvent.click(screen.getByText(/2 reps left in the tank/i))
    expect(mockUpdate).toHaveBeenCalledWith({ rpe: 8 })
  })

  it('allows clearing an already set RPE', () => {
    const mockUpdate = vi.fn()
    render(
      <SessionSetRow
        set={{ ...baseSet, rpe: 8 }}
        onUpdate={mockUpdate}
        onToggleLogged={vi.fn()}
      />
    )

    const rpeBtn = screen.getByRole('button', { name: /set 1 rpe/i })
    expect(rpeBtn).toHaveTextContent('8')
    fireEvent.click(rpeBtn)

    fireEvent.click(screen.getByRole('button', { name: /clear rpe/i }))
    expect(mockUpdate).toHaveBeenCalledWith({ rpe: null })
  })

  it('renders previous set performance hint when previousSet is provided', () => {
    render(
      <SessionSetRow
        set={baseSet}
        previousSet={{ setNumber: 1, weightKg: 80, reps: 6, rpe: 7, isCompleted: true }}
        onUpdate={vi.fn()}
        onToggleLogged={vi.fn()}
      />
    )

    expect(screen.getByTestId('set-hint-1')).toHaveTextContent('Prev: 80kg × 6 @ RPE 7')
  })

  it('omits previous set hint when previousSet is undefined', () => {
    render(
      <SessionSetRow
        set={baseSet}
        onUpdate={vi.fn()}
        onToggleLogged={vi.fn()}
      />
    )

    expect(screen.queryByTestId('set-hint-1')).not.toBeInTheDocument()
  })

  it('selects the whole weight and reps value on focus, so typing replaces it (P21.2)', () => {
    const select = vi.spyOn(HTMLInputElement.prototype, 'select')
    render(<SessionSetRow set={baseSet} onUpdate={vi.fn()} onToggleLogged={vi.fn()} />)
    screen.getByLabelText(/set 1 weight/i).focus()
    screen.getByLabelText(/set 1 reps/i).focus()
    expect(select.mock.contexts).toEqual(
      expect.arrayContaining([screen.getByLabelText(/set 1 weight/i), screen.getByLabelText(/set 1 reps/i)])
    )
    select.mockRestore()
  })
  describe('RPE color (P21.3)', () => {
    const classesOf = (rpe: number) => rpeBadgeColor(rpe).split(' ')

    it.each([10, 8, 6])('shows RPE %s in the picker color while unlogged', (rpe) => {
      render(<SessionSetRow set={{ ...baseSet, rpe }} onUpdate={vi.fn()} onToggleLogged={vi.fn()} />)
      const rpeBtn = screen.getByRole('button', { name: /set 1 rpe/i })
      expect(rpeBtn).toHaveClass(...classesOf(rpe))
      expect(rpeBtn).not.toHaveClass('text-blue-300')
    })

    it('keeps the picker color once the set is logged, while the row stays green', () => {
      render(
        <SessionSetRow set={{ ...baseSet, rpe: 9, isCompleted: true }} onUpdate={vi.fn()} onToggleLogged={vi.fn()} />
      )
      expect(screen.getByRole('button', { name: /set 1 rpe/i })).toHaveClass(...classesOf(9))
      expect(screen.getByTestId('set-row-1')).toHaveClass('border-emerald-500/50')
    })

    it('stays neutral when no RPE is chosen', () => {
      render(<SessionSetRow set={baseSet} onUpdate={vi.fn()} onToggleLogged={vi.fn()} />)
      const rpeBtn = screen.getByRole('button', { name: /set 1 rpe/i })
      expect(rpeBtn).toHaveTextContent('—')
      expect(rpeBtn).toHaveClass('text-gray-500')
    })
  })
})
