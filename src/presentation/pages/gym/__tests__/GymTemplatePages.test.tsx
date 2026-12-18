import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { GymTemplatesPage } from '../GymTemplatesPage'
import { GymTemplateBuilderPage } from '../GymTemplateBuilderPage'
import { useGymTemplateStore } from '../../../stores/gymTemplateStore'
import { useOrganizationStore } from '../../../stores/organizationStore'
import { useAuthStore } from '../../../stores/authStore'
import { useRoutineDraftStore } from '../../../stores/routineDraftStore'
import type { OrgRole } from '@/domain/entities/Organization'
import type { Plan } from '@/domain/entities/Plan'
import type { Routine } from '@/domain/entities/Routine'

const block: Plan = { id: 't1', name: 'Gym 12-week', userId: null, orgId: 'o1', isTemplate: true, createdBy: 'leo', createdByName: 'Leo' }
const day1: Routine = { id: 'r1', name: 'Week 1 day 1', planId: 't1', userId: null, orgId: 'o1', isTemplate: true, createdBy: 'me', createdByName: 'Me', exercises: [] }

const as = (role: OrgRole) => {
  useOrganizationStore.setState({
    memberships: [{ organization: { id: 'o1', name: 'Iron Gym', logoPath: null }, role, joinedAt: '2026-12-16T10:00:00Z' }],
    management: {
      orgId: 'o1', invites: [],
      people: [
        { userId: 'me', email: 'me@x.test', fullName: 'Me', role: 'coach', joinedAt: '2026-12-16T10:00:00Z' },
        { userId: 'm1', email: 'ana@x.test', fullName: 'Ana', role: 'member', joinedAt: '2026-12-17T10:00:00Z' },
        { userId: 'm2', email: 'bruno@x.test', fullName: null, role: 'member', joinedAt: '2026-12-17T11:00:00Z' },
      ],
    },
  })
  useGymTemplateStore.setState({
    orgId: 'o1', plans: [block], routines: [day1], loading: false, error: null,
    fetch: vi.fn().mockResolvedValue(undefined),
    createPlan: vi.fn().mockResolvedValue(block),
    renamePlan: vi.fn().mockResolvedValue(block),
    deletePlan: vi.fn().mockResolvedValue(undefined),
    createRoutine: vi.fn().mockResolvedValue(day1),
    updateRoutine: vi.fn().mockResolvedValue(day1),
    deleteRoutine: vi.fn().mockResolvedValue(undefined),
    assignPlan: vi.fn().mockResolvedValue([{ clientId: 'm1', ok: true, newId: 'c1' }, { clientId: 'm2', ok: false, error: 'Not a current member of this gym' }]),
    assignRoutine: vi.fn().mockResolvedValue([]),
  })
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/gyms/:orgId/templates" element={<GymTemplatesPage />} />
        <Route path="/gyms/:orgId/templates/routines/new" element={<GymTemplateBuilderPage />} />
        <Route path="/gyms/:orgId/templates/routines/:routineId/edit" element={<GymTemplateBuilderPage />} />
      </Routes>
    </MemoryRouter>
  )

beforeEach(() => {
  useAuthStore.setState({ user: { id: 'me', email: 'me@x.test' } })
  useRoutineDraftStore.getState().reset()
})

describe('the gym\'s Templates page (P36.5b)', () => {
  it('shows the gym\'s templates with who wrote them; a coach edits and assigns but never deletes', () => {
    as('coach')
    renderAt('/gyms/o1/templates')
    expect(useGymTemplateStore.getState().fetch).toHaveBeenCalledWith('o1')
    const plan = screen.getByTestId('gym-template-plan')
    expect(plan).toHaveTextContent('Gym 12-week')
    expect(plan).toHaveTextContent('by Leo')
    expect(within(plan).getByTestId('gym-template-routine')).toHaveTextContent('by you')
    expect(screen.getByRole('link', { name: 'Edit Week 1 day 1' })).toHaveAttribute('href', '/gyms/o1/templates/routines/r1/edit')
    expect(screen.getByRole('link', { name: 'Add a routine to Gym 12-week' })).toHaveAttribute('href', '/gyms/o1/templates/routines/new?planId=t1')
    expect(screen.queryByRole('button', { name: /^Delete/ })).not.toBeInTheDocument()
  })

  it('the owner deletes, after confirming', async () => {
    as('owner')
    renderAt('/gyms/o1/templates')
    fireEvent.click(screen.getByRole('button', { name: 'Delete Gym 12-week' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent("Copies already assigned to members aren't affected")
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(useGymTemplateStore.getState().deletePlan).toHaveBeenCalledWith('t1'))
  })

  it('assigns a plan to the gym\'s members (never personal clients), showing each result', async () => {
    as('coach')
    renderAt('/gyms/o1/templates')
    fireEvent.click(screen.getByRole('button', { name: 'Assign Gym 12-week' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getAllByRole('checkbox')).toHaveLength(2)
    fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Ana' }))
    fireEvent.click(within(dialog).getByRole('checkbox', { name: 'bruno@x.test' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Assign to 2' }))
    await waitFor(() => expect(useGymTemplateStore.getState().assignPlan).toHaveBeenCalledWith('t1', ['m1', 'm2']))
    expect(await within(dialog).findByRole('status')).toHaveTextContent('Assigned to Ana.')
    expect(within(dialog).getByRole('alert')).toHaveTextContent('bruno@x.test')
  })

  it('invites a first template when the library is empty', () => {
    as('coach')
    useGymTemplateStore.setState({ plans: [], routines: [] })
    renderAt('/gyms/o1/templates')
    expect(screen.getByText('No gym templates yet')).toBeInTheDocument()
  })
})

describe('the gym template builder (P36.5b)', () => {
  it('starts a draft scoped to the gym\'s library, filed into the plan it came from', () => {
    as('coach')
    renderAt('/gyms/o1/templates/routines/new?planId=t1')
    expect(screen.getByRole('heading', { name: 'New gym template routine' })).toBeInTheDocument()
    expect(useRoutineDraftStore.getState()).toMatchObject({ scope: 'gym-templates:o1', planId: 't1' })
  })

  it('edits any coach\'s template; delete is the owner\'s; a missing one says so', () => {
    as('coach')
    const { unmount } = renderAt('/gyms/o1/templates/routines/r1/edit')
    expect(screen.getByRole('heading', { name: 'Edit gym template routine' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument()
    unmount()
    as('owner')
    useRoutineDraftStore.getState().reset()
    const second = renderAt('/gyms/o1/templates/routines/r1/edit')
    expect(screen.getByRole('button', { name: /delete/i })).toBeInTheDocument()
    second.unmount()
    renderAt('/gyms/o1/templates/routines/gone/edit')
    expect(screen.getByText("This template routine isn't in the gym's library anymore.")).toBeInTheDocument()
  })
})
