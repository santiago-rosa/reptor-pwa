import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { TrainerTemplatesPage } from '../trainer/TrainerTemplatesPage'
import { useTemplateStore } from '../../stores/templateStore'
import { useTrainerClientsStore } from '../../stores/trainerClientsStore'
import { useExerciseStore } from '../../stores/exerciseStore'
import type { TrainerClient } from '@/domain/entities/TrainerClient'

const client = (id: string, name: string, status: TrainerClient['status'] = 'active'): TrainerClient => ({
  id: `l-${id}`, trainerId: 't', trainerName: null, trainerEmail: null, clientId: id,
  clientName: name, clientEmail: null, inviteEmail: null, inviteCode: 'X', status,
})

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/trainer/templates']}>
      <Routes>
        <Route path="/trainer/templates" element={<TrainerTemplatesPage />} />
        <Route path="/trainer/templates/routines/new" element={<p>New template routine page</p>} />
      </Routes>
    </MemoryRouter>
  )

describe('TrainerTemplatesPage', () => {
  beforeEach(() => {
    useTemplateStore.setState({
      plans: [{ id: 'tp', name: '12-wk Strength', isTemplate: true }],
      routines: [
        { id: 'tr-1', name: 'Upper A', planId: 'tp', isTemplate: true, exercises: [{ exerciseId: 'e', orderIndex: 0, sets: 3, repsMin: 8 }] },
        { id: 'tr-2', name: 'Mobility Flow', planId: null, isTemplate: true, exercises: [] },
      ],
      loading: false,
      error: null,
      hasFetched: true,
      fetchTemplates: vi.fn().mockResolvedValue(undefined),
      createPlan: vi.fn().mockResolvedValue({ id: 'tp-2', name: 'Hypertrophy', isTemplate: true }),
      deletePlan: vi.fn().mockResolvedValue(undefined),
      deleteRoutine: vi.fn().mockResolvedValue(undefined),
      assignPlan: vi.fn().mockResolvedValue([
        { clientId: 'c-1', ok: true, newId: 'copy' },
        { clientId: 'c-2', ok: false, error: 'Not one of your active clients' },
      ]),
    })
    useTrainerClientsStore.setState({
      clients: [client('c-1', 'Maria Lopez'), client('c-2', 'John Smith'), client('c-3', 'Old Client', 'archived')],
      loading: false,
      fetchClients: vi.fn().mockResolvedValue(undefined),
    })
  })

  it('refreshes and lists template plans with their routines, plus loose template routines', () => {
    renderPage()
    expect(useTemplateStore.getState().fetchTemplates).toHaveBeenCalledWith(true)
    const plan = screen.getByTestId('template-plan')
    expect(within(plan).getByText('12-wk Strength')).toBeInTheDocument()
    expect(within(plan).getByText('Upper A')).toBeInTheDocument()
    expect(within(plan).getByText('1 exercise')).toBeInTheDocument()
    expect(screen.getByText('Routines not in a plan')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Edit Mobility Flow' })).toHaveAttribute('href', '/trainer/templates/routines/tr-2/edit')
    expect(screen.getByRole('link', { name: 'Add routine to 12-wk Strength' })).toHaveAttribute(
      'href',
      '/trainer/templates/routines/new?planId=tp'
    )
  })

  it('shows an empty state that leads to the template builder', () => {
    useTemplateStore.setState({ plans: [], routines: [] })
    renderPage()
    expect(screen.getByText('No templates yet')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Create a template routine' }))
    expect(screen.getByText('New template routine page')).toBeInTheDocument()
  })

  it('creates a template plan', async () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: '+ New plan' }))
    fireEvent.change(screen.getByLabelText(/folder name/i), { target: { value: 'Hypertrophy' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create' }))
    await waitFor(() => expect(useTemplateStore.getState().createPlan).toHaveBeenCalledWith('Hypertrophy'))
  })

  it('deletes a template after confirmation, explaining client copies are kept', async () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Delete Mobility Flow' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText(/Copies already assigned to clients are not affected/)).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(useTemplateStore.getState().deleteRoutine).toHaveBeenCalledWith('tr-2'))
  })

  it('assigns a plan to several active clients and reports each result', async () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Assign 12-wk Strength' }))
    const dialog = screen.getByRole('dialog')
    expect(useTrainerClientsStore.getState().fetchClients).toHaveBeenCalled()
    // Only active clients are offered
    expect(within(dialog).queryByText('Old Client')).not.toBeInTheDocument()
    const assign = within(dialog).getByRole('button', { name: 'Assign' })
    expect(assign).toBeDisabled()

    fireEvent.click(within(dialog).getByLabelText('Maria Lopez'))
    fireEvent.click(within(dialog).getByLabelText('John Smith'))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Assign to 2' }))

    await waitFor(() => expect(useTemplateStore.getState().assignPlan).toHaveBeenCalledWith('tp', ['c-1', 'c-2']))
    expect(await within(dialog).findByRole('status')).toHaveTextContent('Assigned to Maria Lopez.')
    expect(within(dialog).getByRole('alert')).toHaveTextContent('John Smith: Not one of your active clients')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('starts each assign dialog with a clean selection', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Assign 12-wk Strength' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByLabelText('Maria Lopez'))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))
    fireEvent.click(screen.getByRole('button', { name: 'Assign Upper A' }))
    expect(within(screen.getByRole('dialog')).getByLabelText('Maria Lopez')).not.toBeChecked()
  })

  describe('AI JSON import', () => {
    const catalog = [{ id: '00000000-0000-4000-8000-000000000001', name: 'Barbell Bench Press', muscleGroups: ['chest'], equipment: 'barbell', category: 'strength' }]
    const importJson = JSON.stringify({ routines: [
      { name: 'Push A', exercises: [{ exerciseId: '00000000-0000-4000-8000-000000000001', sets: 4, repsMin: 8, repsMax: 12 }] },
      { name: 'Push B', exercises: [{ exerciseId: '00000000-0000-4000-8000-000000000001', sets: 3, repsMin: 5 }] },
    ] })
    
    it('imports AI-generated routines as templates', async () => {
      useExerciseStore.setState({ exercises: catalog as never, loading: false, fetchExercises: vi.fn().mockResolvedValue(undefined) })
      useTemplateStore.setState({ createRoutine: vi.fn().mockResolvedValue({ id: 'tr-new', name: 'Push A', exercises: [] }) })
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: 'Import JSON' }))
      const dialog = screen.getByRole('dialog')
      expect(within(dialog).getByText('Saved as template routines')).toBeInTheDocument()
      fireEvent.change(within(dialog).getByLabelText('Routine JSON'), { target: { value: importJson } })
      fireEvent.click(within(dialog).getByRole('button', { name: /^Save/ }))
      await waitFor(() => expect(useTemplateStore.getState().createRoutine).toHaveBeenCalledTimes(2))
      expect(useTemplateStore.getState().createRoutine).toHaveBeenNthCalledWith(1, expect.objectContaining({ name: 'Push A' }))
    })
  })
})
