import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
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
})
