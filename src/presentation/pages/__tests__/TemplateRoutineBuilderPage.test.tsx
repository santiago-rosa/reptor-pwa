import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { TemplateRoutineBuilderPage } from '../trainer/TemplateRoutineBuilderPage'
import { useTemplateStore } from '../../stores/templateStore'
import { useRoutineDraftStore } from '../../stores/routineDraftStore'
import type { Routine } from '@/domain/entities/Routine'

const template: Routine = {
  id: 'tr-1', name: 'Upper A', planId: 'tp', isTemplate: true,
  exercises: [{ exerciseId: 'e-1', exerciseName: 'Bench Press', orderIndex: 0, sets: 4, repsMin: 6, repsMax: 8 }],
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/trainer/templates/routines/new" element={<TemplateRoutineBuilderPage />} />
        <Route path="/trainer/templates/routines/:routineId/edit" element={<TemplateRoutineBuilderPage />} />
        <Route path="/trainer/templates" element={<p>Templates page</p>} />
        <Route path="/exercises/pick" element={<p>Picker page</p>} />
      </Routes>
    </MemoryRouter>
  )

describe('TemplateRoutineBuilderPage', () => {
  beforeEach(() => {
    useRoutineDraftStore.getState().reset()
    useTemplateStore.setState({
      plans: [{ id: 'tp', name: '12-wk Strength', isTemplate: true }],
      routines: [template],
      hasFetched: true,
      error: null,
      fetchTemplates: vi.fn().mockResolvedValue(undefined),
      createRoutine: vi.fn().mockResolvedValue({ ...template, id: 'tr-new' }),
      updateRoutine: vi.fn().mockResolvedValue(template),
      deleteRoutine: vi.fn().mockResolvedValue(undefined),
    })
  })

  it('creates a template routine in the chosen template plan and returns to Templates', async () => {
    renderAt('/trainer/templates/routines/new?planId=tp')
    expect(screen.getByRole('heading', { name: 'New template routine' })).toBeInTheDocument()
    expect(screen.getByLabelText('Plan (optional)')).toHaveValue('tp')

    useRoutineDraftStore.getState().addExercises([{ id: 'e-2', name: 'Row' }])
    fireEvent.change(screen.getByLabelText('Routine name'), { target: { value: '  Pull A ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save routine' }))

    await waitFor(() =>
      expect(useTemplateStore.getState().createRoutine).toHaveBeenCalledWith({
        name: 'Pull A',
        planId: 'tp',
        notes: '',
        exercises: [{ exerciseId: 'e-2', orderIndex: 0, sets: 3, repsMin: 8, repsMax: 12, notes: '', supersetGroup: null, targetSeconds: null }],
      })
    )
    expect(await screen.findByText('Templates page')).toBeInTheDocument()
    expect(useRoutineDraftStore.getState()).toMatchObject({ name: '', scope: null })
  })

  it("doesn't reuse another builder's unfinished draft", () => {
    useRoutineDraftStore.setState({ routineId: null, scope: 'some-client-id', name: 'Client WIP', planId: null, exercises: [] })
    renderAt('/trainer/templates/routines/new')
    expect(screen.getByLabelText('Routine name')).toHaveValue('')
  })

  it('never files into a plan that is not a template plan', () => {
    renderAt('/trainer/templates/routines/new?planId=library-plan')
    expect(screen.getByLabelText('Plan (optional)')).toHaveValue('')
  })

  it('edits a template routine', async () => {
    renderAt('/trainer/templates/routines/tr-1/edit')
    expect(screen.getByRole('heading', { name: 'Edit template routine' })).toBeInTheDocument()
    expect(screen.getByLabelText('Routine name')).toHaveValue('Upper A')
    fireEvent.change(screen.getByLabelText('Routine name'), { target: { value: 'Upper B' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save routine' }))
    await waitFor(() =>
      expect(useTemplateStore.getState().updateRoutine).toHaveBeenCalledWith({
        id: 'tr-1',
        name: 'Upper B',
        planId: 'tp',
        notes: '',
        exercises: [{ exerciseId: 'e-1', orderIndex: 0, sets: 4, repsMin: 6, repsMax: 8, notes: '', supersetGroup: null, targetSeconds: null }],
      })
    )
  })

  it('deletes a template after confirmation, saying client copies stay', async () => {
    renderAt('/trainer/templates/routines/tr-1/edit')
    fireEvent.click(screen.getByRole('button', { name: 'Delete routine' }))
    expect(screen.getByText(/Copies already assigned to clients stay/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }))
    await waitFor(() => expect(useTemplateStore.getState().deleteRoutine).toHaveBeenCalledWith('tr-1'))
  })

  it('says when the template no longer exists', () => {
    renderAt('/trainer/templates/routines/gone/edit')
    expect(screen.getByText('Template not found')).toBeInTheDocument()
  })

  it('waits for templates to load on a deep link', () => {
    useTemplateStore.setState({ hasFetched: false, routines: [] })
    renderAt('/trainer/templates/routines/tr-1/edit')
    expect(useTemplateStore.getState().fetchTemplates).toHaveBeenCalled()
    expect(screen.getByLabelText('Loading templates')).toBeInTheDocument()
  })
})
