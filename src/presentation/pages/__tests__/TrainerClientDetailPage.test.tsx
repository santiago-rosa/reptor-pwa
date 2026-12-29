import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { TrainerClientDetailPage } from '../trainer/TrainerClientDetailPage'
import { useTrainerClientsStore } from '../../stores/trainerClientsStore'
import { useClientDetailStore } from '../../stores/clientDetailStore'
import { useAuthStore } from '../../stores/authStore'
import { useTemplateStore } from '../../stores/templateStore'
import { useExerciseStore } from '../../stores/exerciseStore'
import type { TrainerClient } from '@/domain/entities/TrainerClient'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'

const link: TrainerClient = {
  id: 'l-1', trainerId: 't', trainerName: null, trainerEmail: null, clientId: 'c-1',
  clientName: 'Maria Lopez', clientEmail: 'maria@x.co', inviteEmail: null, inviteCode: 'AAA111BBB222', status: 'active',
}

const finished = (id: string, startedAt: string, title = 'Push Day'): WorkoutSession => ({
  id, title, startedAt, finishedAt: startedAt, userId: 'c-1',
  exercises: [{ exerciseId: 'e-1', exerciseName: 'Bench Press', orderIndex: 0, sets: [{ setNumber: 1, weightKg: 60, reps: 8, isCompleted: true }] }],
})

const renderPage = (path = '/trainer/clients/c-1') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/trainer/clients/:clientId" element={<TrainerClientDetailPage />} />
        <Route path="/trainer/clients" element={<p>Roster page</p>} />
        <Route path="/trainer/clients/:clientId/routines/new" element={<p>New routine page</p>} />
        <Route path="/trainer/clients/:clientId/history/:sessionId" element={<p>Session detail page</p>} />
      </Routes>
    </MemoryRouter>
  )

describe('TrainerClientDetailPage', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: { id: 't' } as never })
    useTrainerClientsStore.setState({
      clients: [link],
      stats: {},
      loading: false,
      error: null,
      hasFetched: true,
      fetchClients: vi.fn().mockResolvedValue(undefined),
      archiveLink: vi.fn().mockResolvedValue(undefined),
    })
    useClientDetailStore.setState({
      clientId: 'c-1',
      plans: [
        { id: 'p-1', name: 'Strength Block', userId: 'c-1', createdBy: 't' },
        { id: 'p-2', name: 'My Own Plan', userId: 'c-1', createdBy: 'c-1' },
      ],
      routines: [
        { id: 'r-1', name: 'Upper A', planId: 'p-1', userId: 'c-1', createdBy: 't', exercises: [] },
        { id: 'r-2', name: 'Mobility', planId: null, userId: 'c-1', createdBy: 'c-1', createdByName: 'Maria Lopez', exercises: [] },
      ],
      sessions: [finished('s-1', new Date().toISOString()), { ...finished('s-open', new Date().toISOString(), 'In progress'), finishedAt: null }],
      loading: false,
      error: null,
      loadClient: vi.fn().mockResolvedValue(undefined),
    })
  })

  it("refreshes the roster and loads this client's data", () => {
    renderPage()
    expect(useTrainerClientsStore.getState().fetchClients).toHaveBeenCalledWith(true)
    expect(useClientDetailStore.getState().loadClient).toHaveBeenCalledWith('c-1')
  })

  it('shows the header and overview stats; only finished sessions count', () => {
    renderPage()
    expect(screen.getByRole('heading', { name: 'Maria Lopez' })).toBeInTheDocument()
    expect(screen.getByText('maria@x.co')).toBeInTheDocument()
    expect(screen.getByText('Last workout: Today')).toBeInTheDocument()
    expect(screen.getAllByText('1 workout')).toHaveLength(2) // 7 and 30 days
    expect(screen.getByText('Volume, 7 days').nextElementSibling).toHaveTextContent('480 kg') // 60 kg × 8, finished only
    expect(screen.queryByText('In progress')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '+ Create Plan' })).toBeEnabled()
    expect(screen.getByRole('button', { name: '+ Create Routine' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Assign Template' })).toBeEnabled() // P18.2
  })

  it('switches between the tabs', () => {
    renderPage()
    const tabs = screen.getByRole('tablist', { name: 'Client sections' })
    expect(within(tabs).getAllByRole('tab').map((t) => t.textContent)).toEqual(['Overview', 'Plans & Routines', 'History', 'Progress', 'Payments'])

    fireEvent.click(within(tabs).getByRole('tab', { name: 'Plans & Routines' }))
    expect(screen.getByRole('tab', { name: 'Plans & Routines' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getAllByTestId('client-plan')).toHaveLength(2)

    fireEvent.click(within(tabs).getByRole('tab', { name: 'History' }))
    expect(screen.getByText('Push Day')).toBeInTheDocument()
    expect(screen.queryByText('In progress')).not.toBeInTheDocument()

    fireEvent.click(within(tabs).getByRole('tab', { name: 'Progress' }))
    expect(screen.getByRole('button', { name: 'Bench Press' })).toBeInTheDocument()
    expect(screen.getByText("Select an exercise above to see Maria Lopez's progress.")).toBeInTheDocument()
  })

  it('opens a session from the History tab (P19.2)', () => {
    renderPage('/trainer/clients/c-1?tab=history')
    fireEvent.click(screen.getByRole('button', { name: /Push Day/ }))
    expect(screen.getByText('Session detail page')).toBeInTheDocument()
  })

  it('opens a session from the Overview recent sessions too', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /Push Day/ }))
    expect(screen.getByText('Session detail page')).toBeInTheDocument()
  })

  it('opens the tab from the URL and labels who created each plan/routine', () => {
    renderPage('/trainer/clients/c-1?tab=plans')
    const [own, strength] = screen.getAllByTestId('client-plan') as [HTMLElement, HTMLElement] // sorted by name
    expect(within(strength).getByText('Strength Block')).toBeInTheDocument()
    expect(within(strength).getByText('By you')).toBeInTheDocument()
    // Same author as its plan: no repeated badge on the routine
    expect(within(strength).getAllByText('By you')).toHaveLength(1)
    expect(within(own).getByText('Self-created')).toBeInTheDocument()
    expect(screen.getByText('Routines not in a plan')).toBeInTheDocument()
    // A loose routine the client made
    expect(screen.getAllByText('Self-created')).toHaveLength(2)
  })

  it('shows "not available" for someone who is not (and never was) a client, without loading their data', () => {
    useTrainerClientsStore.setState({ clients: [{ ...link, clientId: 'someone-else' }] })
    renderPage()
    expect(screen.getByText('Client not available')).toBeInTheDocument()
    expect(useClientDetailStore.getState().loadClient).not.toHaveBeenCalled()
  })

  describe('an unlinked (archived) client', () => {
    beforeEach(() => {
      useTrainerClientsStore.setState({ clients: [{ ...link, status: 'archived', endedAt: '2026-11-20T10:00:00Z' }] })
    })

    it('opens a read-only record: loads data, explains the cut-off, no unlink or quick actions', () => {
      renderPage()
      expect(useClientDetailStore.getState().loadClient).toHaveBeenCalledWith('c-1')
      expect(screen.getByRole('status')).toHaveTextContent(/No longer connected since/)
      expect(screen.getByRole('status')).toHaveTextContent(/history up to\s+the unlink date/)
      expect(screen.queryByRole('button', { name: 'Unlink client' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: '+ Create Plan' })).not.toBeInTheDocument()
      expect(screen.getAllByText('Push Day').length).toBeGreaterThan(0)
    })

    it('lets the coach delete their own plans and routines, but not edit or create', () => {
      renderPage('/trainer/clients/c-1?tab=plans')
      expect(screen.getByRole('button', { name: 'Delete Strength Block' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Delete Upper A' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Rename Strength Block' })).not.toBeInTheDocument()
      expect(screen.queryByRole('link', { name: 'Add routine to Strength Block' })).not.toBeInTheDocument()
      expect(screen.queryByRole('link', { name: 'Edit Upper A' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: '+ New plan' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: '+ New routine' })).not.toBeInTheDocument()
    })
  })

  it('never shows data loaded for a different client', () => {
    useClientDetailStore.setState({ clientId: 'someone-else' })
    renderPage()
    expect(screen.getByLabelText('Loading client data')).toBeInTheDocument()
    expect(screen.queryByText('Push Day')).not.toBeInTheDocument()
  })

  it('unlinks after confirmation and returns to the roster', async () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Unlink client' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText(/read-only\s+access to the workouts they logged until now/)).toBeInTheDocument()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Keep' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(useTrainerClientsStore.getState().archiveLink).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Unlink client' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Unlink' }))
    await waitFor(() => expect(screen.getByText('Roster page')).toBeInTheDocument())
    expect(useTrainerClientsStore.getState().archiveLink).toHaveBeenCalledWith('l-1')
    expect(useClientDetailStore.getState().clientId).toBeNull()
  })

  it('keeps the dialog open with an error if unlinking fails', async () => {
    useTrainerClientsStore.setState({ archiveLink: vi.fn().mockRejectedValue(new Error('Link not found')) })
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Unlink client' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Unlink' }))
    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent('Link not found')
  })

  describe('managing plans & routines', () => {
    const writes = () => ({
      createPlan: vi.fn().mockResolvedValue({ id: 'p-3', name: 'Hypertrophy', userId: 'c-1', createdBy: 't' }),
      renamePlan: vi.fn().mockResolvedValue({ id: 'p-1', name: 'Renamed', userId: 'c-1', createdBy: 't' }),
      deletePlan: vi.fn().mockResolvedValue(undefined),
      deleteRoutine: vi.fn().mockResolvedValue(undefined),
    })

    it('creates a plan from the Overview quick action and switches to the plans tab', async () => {
      const w = writes()
      useClientDetailStore.setState(w)
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: '+ Create Plan' }))
      fireEvent.change(screen.getByLabelText(/folder name/i), { target: { value: 'Hypertrophy' } })
      fireEvent.click(screen.getByRole('button', { name: 'Create' }))
      await waitFor(() => expect(w.createPlan).toHaveBeenCalledWith('Hypertrophy'))
      await waitFor(() => expect(screen.getByRole('tab', { name: 'Plans & Routines' })).toHaveAttribute('aria-selected', 'true'))
    })

    it('opens the routine builder for this client from the quick action', () => {
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: '+ Create Routine' }))
      expect(screen.getByText('New routine page')).toBeInTheDocument()
    })

    it('links each routine to its client-scoped editor and each plan to "add routine"', () => {
      renderPage('/trainer/clients/c-1?tab=plans')
      expect(screen.getByRole('link', { name: 'Edit Upper A' })).toHaveAttribute('href', '/trainer/clients/c-1/routines/r-1/edit')
      expect(screen.getByRole('link', { name: 'Add routine to Strength Block' })).toHaveAttribute(
        'href',
        '/trainer/clients/c-1/routines/new?planId=p-1'
      )
    })

    it('renames a plan', async () => {
      const w = writes()
      useClientDetailStore.setState(w)
      renderPage('/trainer/clients/c-1?tab=plans')
      fireEvent.click(screen.getByRole('button', { name: 'Rename Strength Block' }))
      const input = screen.getByLabelText(/folder name/i)
      expect(input).toHaveValue('Strength Block')
      fireEvent.change(input, { target: { value: 'Renamed' } })
      fireEvent.click(screen.getByRole('button', { name: 'Save' }))
      await waitFor(() => expect(w.renamePlan).toHaveBeenCalledWith('p-1', 'Renamed'))
    })

    it('deletes a routine only after confirmation', async () => {
      const w = writes()
      useClientDetailStore.setState(w)
      renderPage('/trainer/clients/c-1?tab=plans')
      fireEvent.click(screen.getByRole('button', { name: 'Delete Upper A' }))
      const dialog = screen.getByRole('dialog')
      expect(within(dialog).getByText(/past workouts stay/)).toBeInTheDocument()
      fireEvent.click(within(dialog).getByRole('button', { name: 'Keep' }))
      expect(w.deleteRoutine).not.toHaveBeenCalled()

      fireEvent.click(screen.getByRole('button', { name: 'Delete Upper A' }))
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))
      await waitFor(() => expect(w.deleteRoutine).toHaveBeenCalledWith('r-1'))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    })

    it('deletes a plan, explaining its routines are kept', async () => {
      const w = writes()
      useClientDetailStore.setState(w)
      renderPage('/trainer/clients/c-1?tab=plans')
      fireEvent.click(screen.getByRole('button', { name: 'Delete Strength Block' }))
      expect(within(screen.getByRole('dialog')).getByText(/routines stay/)).toBeInTheDocument()
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))
      await waitFor(() => expect(w.deletePlan).toHaveBeenCalledWith('p-1'))
    })

    it('keeps the delete dialog open with the error when the delete fails', async () => {
      useClientDetailStore.setState({ ...writes(), deleteRoutine: vi.fn().mockRejectedValue(new Error('permission denied')) })
      renderPage('/trainer/clients/c-1?tab=plans')
      fireEvent.click(screen.getByRole('button', { name: 'Delete Upper A' }))
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))
      expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent('permission denied')
    })

    it('keeps client-made plans/routines read-only', () => {
      renderPage('/trainer/clients/c-1?tab=plans')
      // The client's own plan
      expect(screen.queryByRole('button', { name: 'Rename My Own Plan' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Delete My Own Plan' })).not.toBeInTheDocument()
      expect(screen.queryByRole('link', { name: 'Add routine to My Own Plan' })).not.toBeInTheDocument()
      // The client's own loose routine
      expect(screen.queryByRole('link', { name: 'Edit Mobility' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Delete Mobility' })).not.toBeInTheDocument()
    })

    it('offers create actions even when the client has nothing yet', () => {
      useClientDetailStore.setState({ plans: [], routines: [] })
      renderPage('/trainer/clients/c-1?tab=plans')
      expect(screen.getByText('No plans or routines')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '+ New plan' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '+ New routine' })).toBeInTheDocument()
    })
  })

  describe('assign template (P18.2)', () => {
    beforeEach(() => {
      useTemplateStore.setState({
        plans: [{ id: 'tp', name: '12-wk Strength', isTemplate: true }],
        routines: [{ id: 'tr', name: 'Mobility Flow', planId: null, isTemplate: true, exercises: [] }],
        hasFetched: true,
        error: null,
        fetchTemplates: vi.fn().mockResolvedValue(undefined),
        assignPlan: vi.fn().mockResolvedValue([{ clientId: 'c-1', ok: true, newId: 'copy' }]),
        assignRoutine: vi.fn().mockResolvedValue([{ clientId: 'c-1', ok: false, error: 'Not one of your active clients' }]),
      })
    })

    it('copies the chosen template plan to this client, then reloads and shows the plans tab', async () => {
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: 'Assign Template' }))
      const dialog = screen.getByRole('dialog')
      expect(useTemplateStore.getState().fetchTemplates).toHaveBeenCalledWith(true)
      expect(within(dialog).getByText('Assign a template to Maria Lopez')).toBeInTheDocument()
      expect(within(dialog).getByRole('button', { name: 'Assign' })).toBeDisabled()

      fireEvent.click(within(dialog).getByLabelText(/12-wk Strength/))
      fireEvent.click(within(dialog).getByRole('button', { name: 'Assign' }))

      await waitFor(() => expect(useTemplateStore.getState().assignPlan).toHaveBeenCalledWith('tp', ['c-1']))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      // Once on mount, once more to show the new copy
      expect(useClientDetailStore.getState().loadClient).toHaveBeenCalledTimes(2)
      await waitFor(() => expect(screen.getByRole('tab', { name: 'Plans & Routines' })).toHaveAttribute('aria-selected', 'true'))
    })

    it('keeps the dialog open with the reason when the copy fails', async () => {
      renderPage('/trainer/clients/c-1?tab=plans')
      fireEvent.click(screen.getByRole('button', { name: 'Assign template' }))
      fireEvent.click(within(screen.getByRole('dialog')).getByLabelText(/Mobility Flow/))
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Assign' }))
      expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent('Not one of your active clients')
      expect(useTemplateStore.getState().assignRoutine).toHaveBeenCalledWith('tr', ['c-1'])
    })

    it('is not offered for an unlinked client', () => {
      useTrainerClientsStore.setState({ clients: [{ ...link, status: 'archived' }] })
      renderPage('/trainer/clients/c-1?tab=plans')
      expect(screen.queryByRole('button', { name: 'Assign template' })).not.toBeInTheDocument()
    })
  })

  describe('AI JSON import (P18.3)', () => {
    const catalog = [{ id: '00000000-0000-4000-8000-000000000001', name: 'Barbell Bench Press', muscleGroups: ['chest'], equipment: 'barbell', category: 'strength' }]
    const importJson = JSON.stringify({ routines: [
      { name: 'Push A', exercises: [{ exerciseId: '00000000-0000-4000-8000-000000000001', sets: 4, repsMin: 8, repsMax: 12 }] },
      { name: 'Push B', exercises: [{ exerciseId: '00000000-0000-4000-8000-000000000001', sets: 3, repsMin: 5 }] },
    ] })
    
    beforeEach(() => {
      useExerciseStore.setState({ exercises: catalog as never, loading: false, fetchExercises: vi.fn().mockResolvedValue(undefined) })
      useClientDetailStore.setState({ createRoutine: vi.fn().mockResolvedValue({ id: 'r-new', name: 'Push', exercises: [] }) })
    })

    it("imports AI-generated routines into this client's account", async () => {
      renderPage('/trainer/clients/c-1?tab=plans')
      fireEvent.click(screen.getByRole('button', { name: 'Import JSON' }))
      expect(useExerciseStore.getState().fetchExercises).toHaveBeenCalled()
      const dialog = screen.getByRole('dialog')
      expect(within(dialog).getByText("Saved to Maria Lopez's account")).toBeInTheDocument()
      // No "Save & Start": a trainer doesn't log the client's workout
      fireEvent.change(within(dialog).getByLabelText('Routine JSON'), { target: { value: importJson } })
      expect(within(dialog).queryByRole('button', { name: 'Save & Start' })).not.toBeInTheDocument()
      fireEvent.click(within(dialog).getByRole('button', { name: /^Save/ }))

      const createRoutine = useClientDetailStore.getState().createRoutine
      await waitFor(() => expect(createRoutine).toHaveBeenCalledTimes(2))
      expect(createRoutine).toHaveBeenNthCalledWith(1, {
        name: 'Push A',
        notes: null,
        exercises: [{ exerciseId: '00000000-0000-4000-8000-000000000001', orderIndex: 0, sets: 4, repsMin: 8, repsMax: 12, supersetGroup: null, targetSeconds: null, notes: null }],
      })
      expect(createRoutine).toHaveBeenNthCalledWith(2, expect.objectContaining({ name: 'Push B' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    })

    it('keeps the dialog open with the error when saving fails', async () => {
      useClientDetailStore.setState({ createRoutine: vi.fn().mockRejectedValue(new Error('permission denied')) })
      renderPage('/trainer/clients/c-1?tab=plans')
      fireEvent.click(screen.getByRole('button', { name: 'Import JSON' }))
      const dialog = screen.getByRole('dialog')
      fireEvent.change(within(dialog).getByLabelText('Routine JSON'), { target: { value: importJson } })
      fireEvent.click(within(dialog).getByRole('button', { name: /^Save/ }))
      expect(await within(dialog).findByText('permission denied')).toBeInTheDocument()
    })

    it('is not offered for an unlinked client', () => {
      useTrainerClientsStore.setState({ clients: [{ ...link, status: 'archived' }] })
      renderPage('/trainer/clients/c-1?tab=plans')
      expect(screen.queryByRole('button', { name: 'Import JSON' })).not.toBeInTheDocument()
    })
  })

  it("copies the client's status without their email, also once archived (P43.1)", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    useTrainerClientsStore.setState({ clients: [{ ...link, clientName: null, status: 'archived' }] })
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Export' }))
    fireEvent.click(screen.getByRole('button', { name: 'Copy for an AI chat' }))
    await waitFor(() => expect(writeText).toHaveBeenCalled())
    const text = writeText.mock.calls[0]![0] as string
    expect(text).not.toContain('maria@x.co')
    expect(JSON.parse(text)).toMatchObject({
      athlete: {},
      plans: [{ name: 'My Own Plan', writtenBy: 'athlete' }, { name: 'Strength Block', writtenBy: 'coach', routines: [{ name: 'Upper A' }] }],
      workouts: [{ title: 'Push Day' }],
    })
  })
})
