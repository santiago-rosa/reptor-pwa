import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { GymMemberDetailPage } from '../GymMemberDetailPage'
import { GymRoutineBuilderPage } from '../GymRoutineBuilderPage'
import { useOrganizationStore } from '../../../stores/organizationStore'
import { useGymMemberStore } from '../../../stores/gymMemberStore'
import { useAuthStore } from '../../../stores/authStore'
import { useRoutineDraftStore } from '../../../stores/routineDraftStore'
import type { OrganizationPerson, OrgRole } from '@/domain/entities/Organization'
import type { Plan } from '@/domain/entities/Plan'
import type { Routine } from '@/domain/entities/Routine'

const people: OrganizationPerson[] = [
  { userId: 'me', email: 'me@x.test', fullName: 'Me', role: 'coach', joinedAt: '2026-12-16T10:00:00Z' },
  { userId: 'm1', email: 'ana@x.test', fullName: 'Ana', role: 'member', joinedAt: '2026-12-17T10:00:00Z' },
]
const block: Plan = { id: 'p1', name: 'Gym block', userId: 'm1', orgId: 'o1', createdBy: 'leo', createdByName: 'Leo' }
const dayA: Routine = { id: 'r1', name: 'Day A', planId: 'p1', userId: 'm1', orgId: 'o1', createdBy: 'leo', createdByName: 'Leo', exercises: [] }
const loose: Routine = { id: 'r2', name: 'Mobility', planId: null, userId: 'm1', orgId: 'o1', createdBy: 'me', createdByName: 'Me', exercises: [] }

const as = (role: OrgRole) => {
  useOrganizationStore.setState({
    memberships: [{ organization: { id: 'o1', name: 'Iron Gym', logoPath: null }, role, joinedAt: '2026-12-16T10:00:00Z' }],
    management: { orgId: 'o1', invites: [], people },
  })
  useGymMemberStore.setState({
    orgId: 'o1', memberId: 'm1', plans: [block], routines: [dayA, loose], loading: false, error: null,
    load: vi.fn().mockResolvedValue(undefined),
    createPlan: vi.fn().mockResolvedValue(block),
    renamePlan: vi.fn().mockResolvedValue(block),
    deletePlan: vi.fn().mockResolvedValue(undefined),
    createRoutine: vi.fn().mockResolvedValue(dayA),
    updateRoutine: vi.fn().mockResolvedValue(dayA),
    deleteRoutine: vi.fn().mockResolvedValue(undefined),
  })
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/gyms/:orgId/members/:memberId" element={<GymMemberDetailPage />} />
        <Route path="/gyms/:orgId/members/:memberId/routines/new" element={<GymRoutineBuilderPage />} />
        <Route path="/gyms/:orgId/members/:memberId/routines/:routineId/edit" element={<GymRoutineBuilderPage />} />
      </Routes>
    </MemoryRouter>
  )

beforeEach(() => {
  useAuthStore.setState({ user: { id: 'me', email: 'me@x.test' } })
  useRoutineDraftStore.getState().reset()
})

describe('a gym member\'s page (P36.4b)', () => {
  it('shows the member\'s gym plans and routines, with who wrote them', () => {
    as('coach')
    renderAt('/gyms/o1/members/m1')
    expect(useGymMemberStore.getState().load).toHaveBeenCalledWith('o1', 'm1')
    expect(screen.getByRole('heading', { name: 'Ana' })).toBeInTheDocument()
    const plan = screen.getByTestId('gym-plan')
    expect(plan).toHaveTextContent('Gym block')
    expect(plan).toHaveTextContent('by Leo')
    expect(within(plan).getByText('Day A')).toBeInTheDocument()
    expect(screen.getByText('Routines without a plan')).toBeInTheDocument()
    expect(screen.getAllByTestId('gym-routine')[1]).toHaveTextContent('by you')
  })

  it('any coach adds, renames and edits (the shared pool); only the owner deletes', () => {
    as('coach')
    const { unmount } = renderAt('/gyms/o1/members/m1')
    expect(screen.getByRole('link', { name: 'Add a routine to Gym block' })).toHaveAttribute('href', '/gyms/o1/members/m1/routines/new?planId=p1')
    expect(screen.getByRole('link', { name: 'Edit Day A' })).toHaveAttribute('href', '/gyms/o1/members/m1/routines/r1/edit')
    expect(screen.getByRole('button', { name: 'Rename Gym block' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Delete/ })).not.toBeInTheDocument()
    unmount()
    as('owner')
    renderAt('/gyms/o1/members/m1')
    expect(screen.getByRole('button', { name: 'Delete Gym block' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete Day A' })).toBeInTheDocument()
  })

  it('creates a plan with the plan dialog', async () => {
    as('coach')
    renderAt('/gyms/o1/members/m1')
    fireEvent.click(screen.getByRole('button', { name: 'New plan' }))
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Strength' } })
    fireEvent.submit(screen.getByRole('textbox').closest('form')!)
    await waitFor(() => expect(useGymMemberStore.getState().createPlan).toHaveBeenCalledWith('Strength'))
  })

  it('the owner deletes a plan after confirming; its routines stay', async () => {
    as('owner')
    renderAt('/gyms/o1/members/m1')
    fireEvent.click(screen.getByRole('button', { name: 'Delete Gym block' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('Its routines stay, without a plan')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(useGymMemberStore.getState().deletePlan).toHaveBeenCalledWith('p1'))
  })

  it('says when there\'s nothing yet, and when the person isn\'t a current member', () => {
    as('coach')
    useGymMemberStore.setState({ plans: [], routines: [] })
    const { unmount } = renderAt('/gyms/o1/members/m1')
    expect(screen.getByText('No gym plans yet')).toBeInTheDocument()
    unmount()
    renderAt('/gyms/o1/members/someone-else')
    expect(screen.getByText("This person isn't a current member of this gym.")).toBeInTheDocument()
    expect(useGymMemberStore.getState().load).not.toHaveBeenCalledWith('o1', 'someone-else')
  })
})

describe('the gym routine builder (P36.4b)', () => {
  it('starts a new draft scoped to this gym and member, filed into the plan it was opened from', () => {
    as('coach')
    renderAt('/gyms/o1/members/m1/routines/new?planId=p1')
    expect(screen.getByRole('heading', { name: 'New gym routine' })).toBeInTheDocument()
    expect(screen.getByText('Ana')).toBeInTheDocument()
    expect(useRoutineDraftStore.getState()).toMatchObject({ scope: 'gym:o1:m1', planId: 'p1' })
  })

  it('edits another coach\'s routine (the shared pool); delete is the owner\'s', () => {
    as('coach')
    const { unmount } = renderAt('/gyms/o1/members/m1/routines/r1/edit')
    expect(screen.getByRole('heading', { name: 'Edit gym routine' })).toBeInTheDocument()
    expect(screen.getByText(/by Leo/)).toBeInTheDocument()
    expect(useRoutineDraftStore.getState()).toMatchObject({ routineId: 'r1', scope: 'gym:o1:m1', name: 'Day A' })
    expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument()
    unmount()
    as('owner')
    useRoutineDraftStore.getState().reset()
    renderAt('/gyms/o1/members/m1/routines/r1/edit')
    expect(screen.getByRole('button', { name: /delete/i })).toBeInTheDocument()
  })

  it('a routine that is no longer there says so', () => {
    as('coach')
    renderAt('/gyms/o1/members/m1/routines/gone/edit')
    expect(screen.getByText("This routine isn't in Ana's gym plans anymore.")).toBeInTheDocument()
  })
})
