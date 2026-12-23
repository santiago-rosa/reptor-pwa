import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { ImportRoutineModal } from '../ImportRoutineModal'
import type { Exercise } from '@/domain/entities/Exercise'

const catalog: Exercise[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Barbell Bench Press',
    muscleGroups: ['chest'],
    equipment: 'barbell',
    category: 'strength',
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    name: 'Barbell Back Squat',
    muscleGroups: ['quadriceps'],
    equipment: 'barbell',
    category: 'strength',
  },
]

describe('ImportRoutineModal', () => {
  it('validates pasted JSON, shows preview, and saves routine', async () => {
    const onSaveRoutines = vi.fn().mockResolvedValue(undefined)
    const onClose = vi.fn()

    render(
      <ImportRoutineModal
        isOpen={true}
        exercises={catalog}
        onClose={onClose}
        onSaveRoutines={onSaveRoutines}
      />,
    )

    const textarea = screen.getByLabelText('Routine JSON')
    fireEvent.change(textarea, {
      target: {
        value: JSON.stringify({
          name: 'Push Day',
          notes: null,
          exercises: [
            {
              exerciseId: '00000000-0000-4000-8000-000000000001',
              sets: 4,
              repsMin: 8,
              repsMax: 12,
            },
          ],
        }),
      },
    })

    expect(screen.getByText('Push Day')).toBeInTheDocument()
    expect(screen.getByText('Barbell Bench Press')).toBeInTheDocument()
    expect(screen.getByText('4 × 8–12 reps')).toBeInTheDocument()

    const saveBtn = screen.getByRole('button', { name: 'Save Routine' })
    expect(saveBtn).toBeEnabled()
    fireEvent.click(saveBtn)

    await waitFor(() => {
      expect(onSaveRoutines).toHaveBeenCalledWith([
        {
          name: 'Push Day',
          notes: null,
          exercises: [
            {
              exerciseId: '00000000-0000-4000-8000-000000000001',
              orderIndex: 0,
              sets: 4,
              repsMin: 8,
              repsMax: 12,
              supersetGroup: null, targetSeconds: null,
              notes: null,
            },
          ],
        },
      ])
      expect(onClose).toHaveBeenCalled()
    })
  })

  it('keeps save disabled while an unknown exercise needs a choice (P27.2)', () => {
    render(
      <ImportRoutineModal
        isOpen={true}
        exercises={catalog}
        onClose={vi.fn()}
        onSaveRoutines={vi.fn()}
      />,
    )

    const textarea = screen.getByLabelText('Routine JSON')
    fireEvent.change(textarea, {
      target: {
        value: JSON.stringify({
          name: 'Bad Routine',
          exercises: [
            {
              exerciseName: 'Nonexistent Exercise XYZ',
              sets: 3,
              repsMin: 10,
            },
          ],
        }),
      },
    })

    expect(screen.queryByText(/Validation Errors/)).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Exercises to review' })).toHaveTextContent('Nonexistent Exercise XYZ')
    expect(screen.getAllByText('Needs a choice').length).toBeGreaterThan(0)
    expect(screen.getByText('Choose what to do with "Nonexistent Exercise XYZ".')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save Routine' })).toBeDisabled()
  })

  it('supports fuzzy matching and Save & Start for a single routine', async () => {
    const onSaveAndStart = vi.fn().mockResolvedValue(undefined)
    const onClose = vi.fn()

    render(
      <ImportRoutineModal
        isOpen={true}
        exercises={catalog}
        onClose={onClose}
        onSaveRoutines={vi.fn()}
        onSaveAndStartRoutine={onSaveAndStart}
      />,
    )

    const textarea = screen.getByLabelText('Routine JSON')
    fireEvent.change(textarea, {
      target: {
        value: JSON.stringify({
          name: 'Leg Day',
          exercises: [
            {
              exerciseName: 'Barbell Back Squats',
              sets: 3,
              repsMin: 5,
            },
          ],
        }),
      },
    })

    // A fuzzy match is kept but shown for review, with a way to change it (P27.2)
    expect(screen.getByText('Matched')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Change the match for "Barbell Back Squats"' })).toBeInTheDocument()
    expect(screen.getByText('3 × 5 reps')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Save & Start' }))

    await waitFor(() => {
      expect(onSaveAndStart).toHaveBeenCalledWith({
        name: 'Leg Day',
        notes: null,
        exercises: [
          {
            exerciseId: '00000000-0000-4000-8000-000000000002',
            orderIndex: 0,
            sets: 3,
            repsMin: 5,
            repsMax: null,
            supersetGroup: null, targetSeconds: null,
            notes: null,
          },
        ],
      })
      expect(onClose).toHaveBeenCalled()
    })
  })

  it('previews and saves supersets from the "superset" label (P24.2b)', async () => {
    const onSaveRoutines = vi.fn().mockResolvedValue(undefined)
    render(<ImportRoutineModal isOpen={true} exercises={catalog} onClose={vi.fn()} onSaveRoutines={onSaveRoutines} />)
    fireEvent.change(screen.getByLabelText('Routine JSON'), {
      target: {
        value: JSON.stringify({
          name: 'Full Body',
          exercises: [
            { exerciseId: '00000000-0000-4000-8000-000000000001', sets: 3, repsMin: 8, superset: 'A' },
            { exerciseId: '00000000-0000-4000-8000-000000000002', sets: 3, repsMin: 8, superset: 'A' },
          ],
        }),
      },
    })
    expect(screen.getAllByTestId('superset-badge').map((b) => b.textContent)).toEqual(['A1', 'A2'])
    fireEvent.click(screen.getByRole('button', { name: 'Save Routine' }))
    await waitFor(() => expect(onSaveRoutines).toHaveBeenCalled())
    expect(onSaveRoutines.mock.calls[0]![0][0].exercises.map((e: { supersetGroup: number | null }) => e.supersetGroup)).toEqual([1, 1])
  })

  it('copies the prompt with the user\'s custom exercises, and downloads it as a skill (P27.1)', async () => {
    const custom: Exercise = { id: 'u1', name: 'Patada en máquina ranita', muscleGroups: ['glutes'], equipment: 'machine', createdBy: 'me' }
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const createObjectURL = vi.fn().mockReturnValue('blob:skill')
    const revokeObjectURL = vi.fn()
    Object.assign(URL, { createObjectURL, revokeObjectURL })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    render(<ImportRoutineModal isOpen exercises={[...catalog, custom]} onClose={vi.fn()} onSaveRoutines={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: 'Copy prompt for your AI' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Prompt copied'))
    const prompt = writeText.mock.calls[0]?.[0] as string
    expect(prompt).toContain('Patada en máquina ranita · machine')
    expect(prompt).toContain('Barbell Bench Press · barbell')

    fireEvent.click(screen.getByRole('button', { name: 'Download skill' }))
    const blob = createObjectURL.mock.calls[0]?.[0] as Blob
    expect(await blob.text()).toContain('Patada en máquina ranita')
    expect(click).toHaveBeenCalled()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:skill')
    expect(screen.getByRole('status')).toHaveTextContent('Skill downloaded')
    click.mockRestore()
  })

  it('puts the pasted plan inside the copied prompt (P41.1)', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    render(<ImportRoutineModal isOpen exercises={catalog} onClose={vi.fn()} onSaveRoutines={vi.fn()} />)

    fireEvent.change(screen.getByLabelText('Your plan (optional)'), { target: { value: 'Lunes: press banca 4x8' } })
    fireEvent.click(screen.getByRole('button', { name: 'Copy prompt for your AI' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Prompt and plan copied'))
    expect(writeText.mock.calls[0]?.[0]).toContain('<<<PLAN\nLunes: press banca 4x8\nPLAN>>>')

    // Editing the plan clears the old status, so it never claims a stale copy
    fireEvent.change(screen.getByLabelText('Your plan (optional)'), { target: { value: '' } })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('says so when copying fails, and waits for the exercise list before offering the prompt', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) }, configurable: true })
    const { rerender } = render(
      <ImportRoutineModal isOpen exercises={[]} exercisesLoading onClose={vi.fn()} onSaveRoutines={vi.fn()} />,
    )
    expect(screen.getByRole('button', { name: 'Copy prompt for your AI' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Download skill' })).toBeDisabled()

    rerender(<ImportRoutineModal isOpen exercises={catalog} onClose={vi.fn()} onSaveRoutines={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Copy prompt for your AI' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent("Couldn't copy"))
  })

  it('previews coach notes and saves them with the routine (P27.1)', async () => {
    const onSaveRoutines = vi.fn().mockResolvedValue(undefined)
    render(<ImportRoutineModal isOpen exercises={catalog} onClose={vi.fn()} onSaveRoutines={onSaveRoutines} />)

    fireEvent.change(screen.getByLabelText('Routine JSON'), {
      target: {
        value: JSON.stringify({
          name: 'Piernas',
          notes: 'Calentar 10 min',
          exercises: [{ exerciseName: 'Barbell Back Squat', sets: 3, repsMin: 12, notes: '5–10 kg por lado' }],
        }),
      },
    })
    expect(screen.getByText('Calentar 10 min')).toBeInTheDocument()
    expect(screen.getByText('5–10 kg por lado')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Save Routine' }))
    await waitFor(() => expect(onSaveRoutines).toHaveBeenCalled())
    expect(onSaveRoutines.mock.calls[0]?.[0]).toMatchObject([
      { name: 'Piernas', notes: 'Calentar 10 min', exercises: [{ exerciseId: catalog[1]!.id, notes: '5–10 kg por lado' }] },
    ])
  })

  describe('resolving unknown exercises (P27.2)', () => {
    const ranita = (custom?: unknown) =>
      JSON.stringify({
        name: 'Piernas',
        exercises: [
          { exerciseName: 'Barbell Back Squat', sets: 3, repsMin: 12 },
          { exerciseName: 'Patada ranita', sets: 3, repsMin: 10, notes: '50–80 kg', ...(custom ? { custom } : {}) },
        ],
      })
    const createdRanita: Exercise = { id: 'new-ranita', name: 'Patada ranita', muscleGroups: ['glutes'], equipment: 'machine', createdBy: 'me' }

    it("creates an exercise from the AI's hint first, then saves the routine with it", async () => {
      const onCreateExercise = vi.fn().mockResolvedValue(createdRanita)
      const onSaveRoutines = vi.fn().mockResolvedValue(undefined)
      render(<ImportRoutineModal isOpen exercises={catalog} onClose={vi.fn()} onSaveRoutines={onSaveRoutines} onCreateExercise={onCreateExercise} />)

      fireEvent.change(screen.getByLabelText('Routine JSON'), { target: { value: ranita({ muscleGroup: 'glutes', equipment: 'machine' }) } })
      expect(screen.getByRole('button', { name: 'Create' })).toHaveAttribute('aria-pressed', 'true')
      expect(screen.getByLabelText('Muscle group for "Patada ranita"')).toHaveValue('glutes')
      expect(screen.getByText('New')).toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: 'Save Routine' }))
      await waitFor(() => expect(onSaveRoutines).toHaveBeenCalled())
      expect(onCreateExercise).toHaveBeenCalledWith({ name: 'Patada ranita', muscleGroup: 'glutes', equipment: 'machine' })
      expect(onSaveRoutines.mock.calls[0]?.[0][0].exercises).toMatchObject([
        { exerciseId: catalog[1]!.id },
        { exerciseId: 'new-ranita', notes: '50–80 kg' },
      ])
    })

    it('lets the user pick the muscle group and equipment when the AI gave none', () => {
      render(<ImportRoutineModal isOpen exercises={catalog} onClose={vi.fn()} onSaveRoutines={vi.fn()} onCreateExercise={vi.fn()} />)
      fireEvent.change(screen.getByLabelText('Routine JSON'), { target: { value: ranita() } })
      const save = screen.getByRole('button', { name: 'Save Routine' })

      fireEvent.click(screen.getByRole('button', { name: 'Create' }))
      expect(save).toBeDisabled()
      fireEvent.change(screen.getByLabelText('Muscle group for "Patada ranita"'), { target: { value: 'glutes' } })
      fireEvent.change(screen.getByLabelText('Equipment for "Patada ranita"'), { target: { value: 'machine' } })
      expect(save).toBeEnabled()
    })

    it('maps an unknown exercise to a listed one, or skips it', async () => {
      const onSaveRoutines = vi.fn().mockResolvedValue(undefined)
      const onCreateExercise = vi.fn()
      render(<ImportRoutineModal isOpen exercises={catalog} onClose={vi.fn()} onSaveRoutines={onSaveRoutines} onCreateExercise={onCreateExercise} />)
      fireEvent.change(screen.getByLabelText('Routine JSON'), { target: { value: ranita() } })

      fireEvent.click(screen.getByRole('button', { name: 'Use existing' }))
      fireEvent.change(screen.getByLabelText('Search an exercise for "Patada ranita"'), { target: { value: 'bench' } })
      fireEvent.click(screen.getByRole('button', { name: 'Barbell Bench Press' }))
      fireEvent.click(screen.getByRole('button', { name: 'Save Routine' }))
      await waitFor(() => expect(onSaveRoutines).toHaveBeenCalledTimes(1))
      expect(onSaveRoutines.mock.calls[0]?.[0][0].exercises.map((e: { exerciseId: string }) => e.exerciseId)).toEqual([catalog[1]!.id, catalog[0]!.id])
      expect(onCreateExercise).not.toHaveBeenCalled()
    })

    it('saves without a skipped exercise, and offers no "Create" where creating isn\'t possible', async () => {
      const onSaveRoutines = vi.fn().mockResolvedValue(undefined)
      render(<ImportRoutineModal isOpen exercises={catalog} onClose={vi.fn()} onSaveRoutines={onSaveRoutines} />)
      fireEvent.change(screen.getByLabelText('Routine JSON'), { target: { value: ranita({ muscleGroup: 'glutes', equipment: 'machine' }) } })

      expect(screen.queryByRole('button', { name: 'Create' })).not.toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Skip' }))
      expect(screen.getByText('Skipped')).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Save Routine' }))
      await waitFor(() => expect(onSaveRoutines).toHaveBeenCalled())
      expect(onSaveRoutines.mock.calls[0]?.[0][0].exercises).toHaveLength(1)
    })

    it('keeps the dialog open with an offline message when creating fails without a connection', async () => {
      const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
      const onSaveRoutines = vi.fn()
      render(
        <ImportRoutineModal
          isOpen
          exercises={catalog}
          onClose={vi.fn()}
          onSaveRoutines={onSaveRoutines}
          onCreateExercise={vi.fn().mockRejectedValue(new Error('Failed to fetch'))}
        />,
      )
      fireEvent.change(screen.getByLabelText('Routine JSON'), { target: { value: ranita({ muscleGroup: 'glutes', equipment: 'machine' }) } })
      fireEvent.click(screen.getByRole('button', { name: 'Save Routine' }))
      expect(await screen.findByText("You're offline. Importing needs a connection.")).toBeInTheDocument()
      expect(onSaveRoutines).not.toHaveBeenCalled()
      onLine.mockRestore()
    })
  })
})
