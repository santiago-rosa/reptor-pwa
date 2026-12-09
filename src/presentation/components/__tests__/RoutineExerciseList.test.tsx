import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, within, act } from '@testing-library/react'
import { LONG_PRESS_MS } from '../../hooks/useLongPress'
import { RoutineExerciseList } from '../RoutineExerciseList'
import { useRoutineDraftStore, draftExercisesToInput } from '../../stores/routineDraftStore'

describe('RoutineExerciseList supersets (P24.2b)', () => {
  beforeEach(() => {
    useRoutineDraftStore.getState().reset()
    useRoutineDraftStore.getState().addExercises([
      { id: 'bench', name: 'Bench Press' },
      { id: 'row', name: 'Barbell Row' },
      { id: 'curl', name: 'Curl' },
    ])
  })

  const groups = () => draftExercisesToInput(useRoutineDraftStore.getState().exercises).map((e) => e.supersetGroup)

  it('links neighbours into a lettered superset and unlinks them', () => {
    render(<RoutineExerciseList />)
    expect(screen.queryByRole('region', { name: /superset/i })).not.toBeInTheDocument()
    // One link button between every two neighbours, none after the last exercise
    expect(screen.getAllByRole('button', { name: /^link .* as a superset$/i })).toHaveLength(2)

    fireEvent.click(screen.getByRole('button', { name: 'Link Bench Press with Barbell Row as a superset' }))
    expect(groups()).toEqual([1, 1, null])
    const group = screen.getByRole('region', { name: 'Superset A' })
    expect(within(group).getAllByTestId('superset-badge').map((b) => b.textContent)).toEqual(['A1', 'A2'])
    expect(within(group).queryByText('Curl')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Unlink Bench Press and Barbell Row' })).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(screen.getByRole('button', { name: 'Link Barbell Row with Curl as a superset' }))
    expect(groups()).toEqual([1, 1, 1])

    fireEvent.click(screen.getByRole('button', { name: 'Unlink Bench Press and Barbell Row' }))
    expect(groups()).toEqual([null, 1, 1])
    expect(within(screen.getByRole('region', { name: 'Superset A' })).queryByText('Bench Press')).not.toBeInTheDocument()
  })

  it('removing a partner leaves the other exercise standalone', () => {
    useRoutineDraftStore.getState().toggleSupersetWithNext(0)
    render(<RoutineExerciseList />)
    fireEvent.click(screen.getByRole('button', { name: 'Remove Barbell Row' }))
    expect(screen.queryByRole('region', { name: /superset/i })).not.toBeInTheDocument()
    expect(screen.queryByTestId('superset-badge')).not.toBeInTheDocument()
  })

  it('holding an exercise opens reorder mode; moves keep supersets consistent (P24.2c)', () => {
    vi.useFakeTimers()
    render(<RoutineExerciseList />)
    fireEvent.pointerDown(screen.getByText('Curl'), { button: 0, clientX: 5, clientY: 5 })
    act(() => vi.advanceTimersByTime(LONG_PRESS_MS))
    vi.useRealTimers()

    expect(screen.getByRole('region', { name: 'Reorder exercises' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Move Curl up' }))
    fireEvent.click(screen.getByRole('button', { name: 'Move Curl up' }))
    const names = () => useRoutineDraftStore.getState().exercises.map((e) => e.exerciseName)
    expect(names()).toEqual(['Curl', 'Bench Press', 'Barbell Row'])
    expect(draftExercisesToInput(useRoutineDraftStore.getState().exercises).map((e) => e.orderIndex)).toEqual([0, 1, 2])

    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('region', { name: 'Reorder exercises' })).not.toBeInTheDocument()
  })

  it('the Reorder button opens the same mode, and dropping between superset members joins them', () => {
    useRoutineDraftStore.getState().toggleSupersetWithNext(0) // Bench + Row = A
    render(<RoutineExerciseList />)
    fireEvent.click(screen.getByRole('button', { name: 'Reorder' }))
    fireEvent.click(screen.getByRole('button', { name: 'Move Curl up' })) // between Bench and Row
    expect(groups()).toEqual([1, 1, 1])
    expect(useRoutineDraftStore.getState().exercises.map((e) => e.exerciseName)).toEqual(['Bench Press', 'Curl', 'Barbell Row'])
  })
})
