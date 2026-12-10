import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { TrainerRoutineBuilderPage } from '../trainer/TrainerRoutineBuilderPage'
import { useTrainerClientsStore } from '../../stores/trainerClientsStore'
import { useClientDetailStore } from '../../stores/clientDetailStore'
import { useRoutineDraftStore } from '../../stores/routineDraftStore'
import { useAuthStore } from '../../stores/authStore'
import type { TrainerClient } from '@/domain/entities/TrainerClient'
import type { Routine } from '@/domain/entities/Routine'

const link: TrainerClient = {
  id: 'l-1', trainerId: 't', trainerName: null, trainerEmail: null, clientId: 'c-1',
  clientName: 'Maria Lopez', clientEmail: 'maria@x.co', inviteEmail: null, inviteCode: 'AAA111BBB222', status: 'active',
}

const selfMade: Routine = {
  id: 'r-1', name: 'Her Legs', planId: 'p-1', userId: 'c-1', createdBy: 'c-1',
  exercises: [{ exerciseId: 'e-1', exerciseName: 'Squat', orderIndex: 0, sets: 4, repsMin: 5, repsMax: 5 }],
}

const mine: Routine = {
  id: 'r-2', name: 'Coach Legs', planId: 'p-1', userId: 'c-1', createdBy: 't',
  exercises: [{ exerciseId: 'e-1', exerciseName: 'Squat', orderIndex: 0, sets: 4, repsMin: 5, repsMax: 5 }],
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/trainer/clients/:clientId/routines/new" element={<TrainerRoutineBuilderPage />} />
        <Route path="/trainer/clients/:clientId/routines/:routineId/edit" element={<TrainerRoutineBuilderPage />} />
        <Route path="/trainer/clients/:clientId" element={<p>Client detail page</p>} />
        <Route path="/exercises/pick" element={<p>Picker page</p>} />
      </Routes>
    </MemoryRouter>
  )

const withDraft = (name: string) =>
  useRoutineDraftStore.setState({
    routineId: null, scope: 'c-1', name, planId: null,
    exercises: [{ exerciseId: 'e-2', exerciseName: 'Bench Press', order: 0, sets: 3, repsMin: 8, repsMax: 12 }],
  })

describe('TrainerRoutineBuilderPage', () => {
  beforeEach(() => {
    useRoutineDraftStore.getState().reset()
    useAuthStore.setState({ user: { id: 't' } as never })
    useTrainerClientsStore.setState({ clients: [link], hasFetched: true, error: null, fetchClients: vi.fn().mockResolvedValue(undefined) })
    useClientDetailStore.setState({
      clientId: 'c-1',
      plans: [
        { id: 'p-1', name: 'Strength Block', userId: 'c-1', createdBy: 't' },
        { id: 'p-2', name: 'Her Own Plan', userId: 'c-1', createdBy: 'c-1' },
        { id: 'p-3', name: 'Mobility', userId: 'c-1', createdBy: 'co-coach' },
      ],
      routines: [selfMade, mine],
      sessions: [],
      loading: false,
      error: null,
      loadClient: vi.fn().mockResolvedValue(undefined),
      createRoutine: vi.fn().mockResolvedValue({ id: 'r-new', name: 'Push', exercises: [] }),
      updateRoutine: vi.fn().mockResolvedValue(mine),
      deleteRoutine: vi.fn().mockResolvedValue(undefined),
    })
  })

  it("creates a routine in the client's account with the chosen plan, then returns to the plans tab", async () => {
    withDraft('')
    renderAt('/trainer/clients/c-1/routines/new')
    expect(screen.getByRole('heading', { name: 'New routine' })).toBeInTheDocument()
    expect(screen.getByText('Maria Lopez')).toBeInTheDocument()

    const save = screen.getByRole('button', { name: 'Save routine' })
    expect(save).toBeDisabled() // no name yet
    fireEvent.change(screen.getByLabelText('Routine name'), { target: { value: '  Push  ' } })
    fireEvent.change(screen.getByLabelText('Plan (optional)'), { target: { value: 'p-1' } })
    fireEvent.click(save)

    await waitFor(() =>
      expect(useClientDetailStore.getState().createRoutine).toHaveBeenCalledWith({
        name: 'Push',
        planId: 'p-1',
        notes: '',
        exercises: [{ exerciseId: 'e-2', orderIndex: 0, sets: 3, repsMin: 8, repsMax: 12, notes: '', supersetGroup: null, targetSeconds: null }],
      })
    )
    expect(await screen.findByText('Client detail page')).toBeInTheDocument()
    expect(useRoutineDraftStore.getState()).toMatchObject({ name: '', exercises: [], scope: null })
  })

  it('saves the coach\'s routine notes and exercise cues for the client (P20.1)', async () => {
    withDraft('Push')
    renderAt('/trainer/clients/c-1/routines/new')
    fireEvent.change(screen.getByLabelText('Routine notes (optional)'), { target: { value: 'Warm up 10 min' } })
    fireEvent.click(screen.getByRole('button', { name: '+ Add note' }))
    fireEvent.change(screen.getByLabelText('Notes for Bench Press'), { target: { value: 'Elbows tucked' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save routine' }))

    await waitFor(() =>
      expect(useClientDetailStore.getState().createRoutine).toHaveBeenCalledWith(
        expect.objectContaining({
          notes: 'Warm up 10 min',
          exercises: [expect.objectContaining({ exerciseId: 'e-2', notes: 'Elbows tucked' })],
        })
      )
    )
  })

  it('preselects the plan from ?planId= and ignores a plan that is not this client\'s', () => {
    renderAt('/trainer/clients/c-1/routines/new?planId=p-1')
    expect(screen.getByLabelText('Plan (optional)')).toHaveValue('p-1')
  })

  it('never saves a foreign plan id', async () => {
    renderAt('/trainer/clients/c-1/routines/new?planId=someone-elses')
    expect(screen.getByLabelText('Plan (optional)')).toHaveValue('')
    useRoutineDraftStore.getState().addExercises([{ id: 'e-2', name: 'Bench' }])
    fireEvent.change(screen.getByLabelText('Routine name'), { target: { value: 'Push' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save routine' }))
    await waitFor(() =>
      expect(useClientDetailStore.getState().createRoutine).toHaveBeenCalledWith(expect.objectContaining({ planId: null }))
    )
  })

  it("starts clean instead of reusing the trainer's own unfinished draft", () => {
    useRoutineDraftStore.setState({ routineId: null, scope: null, name: 'My own WIP', planId: null, exercises: [] })
    renderAt('/trainer/clients/c-1/routines/new')
    expect(screen.getByLabelText('Routine name')).toHaveValue('')
  })

  it('keeps the draft when coming back from the exercise picker', () => {
    withDraft('Push')
    renderAt('/trainer/clients/c-1/routines/new')
    expect(screen.getByLabelText('Routine name')).toHaveValue('Push')
    fireEvent.click(screen.getByRole('button', { name: '+ Add exercises' }))
    expect(screen.getByText('Picker page')).toBeInTheDocument()
    expect(useRoutineDraftStore.getState().name).toBe('Push')
  })

  it('only offers plans this trainer wrote (not the client\'s or a co-coach\'s)', () => {
    renderAt('/trainer/clients/c-1/routines/new?planId=p-2')
    const select = screen.getByLabelText('Plan (optional)')
    expect(select).toHaveValue('')
    expect(screen.getByRole('option', { name: 'Strength Block' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Her Own Plan' })).not.toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Mobility' })).not.toBeInTheDocument()
  })

  it('shows a routine the client made as read-only, with no save or delete', () => {
    renderAt('/trainer/clients/c-1/routines/r-1/edit')
    expect(screen.getByText('Read-only routine')).toBeInTheDocument()
    expect(screen.getByText(/Maria Lopez created it, so only they can edit "Her Legs"/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save routine' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete routine' })).not.toBeInTheDocument()
  })

  it("edits a routine the trainer wrote and saves it for the client", async () => {
    renderAt('/trainer/clients/c-1/routines/r-2/edit')
    expect(screen.getByRole('heading', { name: 'Edit routine' })).toBeInTheDocument()
    expect(screen.getByLabelText('Routine name')).toHaveValue('Coach Legs')
    expect(screen.getByLabelText('Plan (optional)')).toHaveValue('p-1')

    fireEvent.change(screen.getByLabelText('Routine name'), { target: { value: 'Legs v2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save routine' }))
    await waitFor(() =>
      expect(useClientDetailStore.getState().updateRoutine).toHaveBeenCalledWith({
        id: 'r-2',
        name: 'Legs v2',
        planId: 'p-1',
        notes: '',
        exercises: [{ exerciseId: 'e-1', orderIndex: 0, sets: 4, repsMin: 5, repsMax: 5, notes: '', supersetGroup: null, targetSeconds: null }],
      })
    )
  })

  it('deletes the routine after confirmation', async () => {
    renderAt('/trainer/clients/c-1/routines/r-2/edit')
    fireEvent.click(screen.getByRole('button', { name: 'Delete routine' }))
    expect(screen.getByText(/past workouts stay/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }))
    await waitFor(() => expect(useClientDetailStore.getState().deleteRoutine).toHaveBeenCalledWith('r-2'))
    expect(await screen.findByText('Client detail page')).toBeInTheDocument()
  })

  it('shows the error and stays on the page when saving fails', async () => {
    useClientDetailStore.setState({ updateRoutine: vi.fn().mockRejectedValue(new Error('permission denied')) })
    renderAt('/trainer/clients/c-1/routines/r-2/edit')
    fireEvent.click(screen.getByRole('button', { name: 'Save routine' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('permission denied')
    expect(screen.getByRole('heading', { name: 'Edit routine' })).toBeInTheDocument()
  })

  it('says when the routine no longer exists', () => {
    renderAt('/trainer/clients/c-1/routines/gone/edit')
    expect(screen.getByText('Routine not found')).toBeInTheDocument()
  })

  it("loads the client's data on a deep link, without showing another client's routines", () => {
    useClientDetailStore.setState({ clientId: 'other', routines: [{ ...selfMade, userId: 'other' }] })
    renderAt('/trainer/clients/c-1/routines/r-1/edit')
    expect(useClientDetailStore.getState().loadClient).toHaveBeenCalledWith('c-1')
    expect(screen.getByLabelText('Loading routine')).toBeInTheDocument()
    expect(screen.queryByDisplayValue('Her Legs')).not.toBeInTheDocument()
  })

  it('refuses for someone who is not an active client', () => {
    useTrainerClientsStore.setState({ clients: [{ ...link, status: 'archived' }] })
    useClientDetailStore.setState({ clientId: null })
    renderAt('/trainer/clients/c-1/routines/new')
    expect(screen.getByText('Client not available')).toBeInTheDocument()
    expect(useClientDetailStore.getState().loadClient).not.toHaveBeenCalled()
  })
})
