import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { GymLayout } from '../../../layouts/GymLayout'
import { GymOverviewPage } from '../GymOverviewPage'
import { GymSettingsPage } from '../GymSettingsPage'
import { useOrganizationStore } from '../../../stores/organizationStore'
import { useGymDashboardStore } from '../../../stores/gymDashboardStore'
import { useProfileStore } from '../../../stores/profileStore'
import type { GymAction, GymMemberActivity, OrganizationPerson, OrgRole } from '@/domain/entities/Organization'

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString()
const people: OrganizationPerson[] = [
  { userId: 'u0', email: 'olga@x.test', fullName: 'Olga', role: 'owner', joinedAt: daysAgo(90) },
  { userId: 'u1', email: 'leo@x.test', fullName: 'Leo', role: 'coach', joinedAt: daysAgo(90) },
  { userId: 'm1', email: 'ana@x.test', fullName: 'Ana', role: 'member', joinedAt: daysAgo(60) },
  { userId: 'm2', email: 'bruno@x.test', fullName: null, role: 'member', joinedAt: daysAgo(60) },
]
const activity: GymMemberActivity[] = [
  { userId: 'm1', joinedAt: daysAgo(60), lastWorkoutAt: daysAgo(0), workouts7d: 3, workouts30d: 9 },
  { userId: 'm2', joinedAt: daysAgo(60), lastWorkoutAt: null, workouts7d: 0, workouts30d: 0 },
]
const log: GymAction[] = [
  { id: 7, action: 'remove', detail: 'reptor', createdAt: daysAgo(0), actorName: null, targetName: 'Max' },
  { id: 6, action: 'rename', detail: 'Iron Gym Centro', createdAt: daysAgo(0), actorName: 'Olga', targetName: null },
  { id: 5, action: 'remove', detail: null, createdAt: daysAgo(1), actorName: 'Olga', targetName: 'Leo' },
  { id: 4, action: 'create_invite', detail: 'member', createdAt: daysAgo(2), actorName: 'Olga', targetName: null },
  { id: 3, action: 'revoke_invite', detail: null, createdAt: daysAgo(3), actorName: 'Olga', targetName: null },
  { id: 2, action: 'set_owner', detail: null, createdAt: daysAgo(4), actorName: null, targetName: 'Olga' },
  { id: 1, action: 'create_gym', detail: null, createdAt: daysAgo(4), actorName: null, targetName: null },
]

const as = (role: OrgRole) =>
  useOrganizationStore.setState({
    memberships: [{ organization: { id: 'o1', name: 'Iron Gym', logoPath: null }, role, joinedAt: daysAgo(90) }],
    management: { orgId: 'o1', invites: [], people },
    managementError: null,
    fetchManagement: vi.fn().mockResolvedValue(undefined),
    rename: vi.fn().mockResolvedValue(undefined),
  })

beforeEach(() => {
  useProfileStore.setState({ profile: { id: 'u0', email: 'olga@x.test', fullName: 'Olga', isTrainer: false } })
  useGymDashboardStore.setState({
    orgId: 'o1', activity, error: null, log, logError: null,
    pendingReviews: [{ sessionId: 's1', clientId: 'm1', title: 'Leg day', startedAt: daysAgo(0) }],
    fetch: vi.fn().mockResolvedValue(undefined),
    fetchLog: vi.fn().mockResolvedValue(undefined),
  })
})

const renderGym = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/gyms/:orgId" element={<GymLayout />}>
          <Route path="overview" element={<GymOverviewPage />} />
          <Route path="settings" element={<GymSettingsPage />} />
        </Route>
      </Routes>
    </MemoryRouter>
  )

describe('the gym overview (P36.7a)', () => {
  it('shows a coach the counts, the feedback list, members going quiet and recent activity', () => {
    as('coach')
    renderGym('/gyms/o1/overview')
    expect(useGymDashboardStore.getState().fetch).toHaveBeenCalledWith('o1')
    const stats = screen.getByLabelText('Gym at a glance')
    expect(stats).toHaveTextContent('Members2')
    expect(stats).toHaveTextContent('Coaches2')
    expect(stats).toHaveTextContent('Workouts, last 7 days3')
    expect(stats).toHaveTextContent('Members training, last 7 days1 / 2')

    expect(screen.getByRole('link', { name: /Leg day.*Ana/ })).toHaveAttribute('href', '/gyms/o1/members/m1/workouts/s1')

    const quiet = screen.getByRole('region', { name: /Going quiet/ })
    expect(within(quiet).getByRole('link', { name: 'Open bruno@x.test' })).toHaveAttribute('href', '/gyms/o1/members/m2')
    expect(within(quiet).getByText(/No workouts yet · joined/)).toBeInTheDocument()

    const recent = screen.getByRole('region', { name: 'Recent activity' })
    expect(within(recent).getByRole('link', { name: 'Open Ana' })).toHaveAttribute('href', '/gyms/o1/members/m1?tab=workouts')
    expect(within(recent).getByText('Last workout: Today · 3 in 7 days · 9 in 30 days')).toBeInTheDocument()
    expect(within(recent).queryByText(/bruno/)).not.toBeInTheDocument()

    expect(screen.queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument()
  })

  it('says when nobody is going quiet', () => {
    as('coach')
    useGymDashboardStore.setState({ activity: [activity[0]!] })
    renderGym('/gyms/o1/overview')
    expect(screen.getByText('Nobody is going quiet: every member trained in the last 14 days.')).toBeInTheDocument()
  })

  it('the owner reaches Settings from the header and the sidebar, never from the phone\'s bottom bar', () => {
    as('owner')
    renderGym('/gyms/o1/overview')
    const main = screen.getByRole('main')
    expect(within(main).getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/gyms/o1/settings')
    expect(within(screen.getByTestId('gym-sidebar')).getByRole('link', { name: 'Settings' })).toBeInTheDocument()
    const mobile = screen.getByRole('navigation', { name: 'Gym mobile navigation' })
    expect(within(mobile).getByRole('link', { name: 'Overview' })).toHaveAttribute('href', '/gyms/o1/overview')
    expect(within(mobile).queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument()
  })

  it('an empty gym invites the owner to share the member link', () => {
    as('owner')
    useGymDashboardStore.setState({ activity: [], pendingReviews: [] })
    renderGym('/gyms/o1/overview')
    expect(screen.getByText('No members yet')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Invite members' })).toHaveAttribute('href', '/gyms/o1/invite')
  })

  it('shows a loading error', () => {
    as('coach')
    useGymDashboardStore.setState({ activity: null, error: 'Failed to fetch' })
    renderGym('/gyms/o1/overview')
    expect(screen.getByRole('alert')).toBeInTheDocument()
  })
})

describe('the gym settings (P36.7a)', () => {
  it('sends a coach to the overview', () => {
    as('coach')
    renderGym('/gyms/o1/settings')
    expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument()
    expect(useGymDashboardStore.getState().fetchLog).not.toHaveBeenCalled()
  })

  it('the owner renames the gym, and the log reloads', async () => {
    as('owner')
    renderGym('/gyms/o1/settings')
    const field = screen.getByLabelText('Name')
    expect(field).toHaveValue('Iron Gym')
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    fireEvent.change(field, { target: { value: 'Iron Gym Centro' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(useOrganizationStore.getState().rename).toHaveBeenCalledWith('o1', 'Iron Gym Centro'))
    expect(await screen.findByRole('status')).toHaveTextContent('Name saved')
    expect(useGymDashboardStore.getState().fetchLog).toHaveBeenCalledTimes(2)
  })

  it('shows why a rename failed', async () => {
    as('owner')
    useOrganizationStore.setState({ rename: vi.fn().mockRejectedValue(new Error('Failed to rename the gym: offline')) })
    renderGym('/gyms/o1/settings')
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'X' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })

  it('lists the action log in words, the app admin as Reptor', () => {
    as('owner')
    renderGym('/gyms/o1/settings')
    const entries = within(screen.getByRole('region', { name: 'Activity log' })).getAllByRole('listitem').map((li) => li.firstChild?.textContent)
    expect(entries).toEqual([
      'Reptor removed Max', // from the admin org chart (P39.3)
      'Olga renamed the gym to "Iron Gym Centro"',
      'Olga removed Leo',
      'Olga made a new member link',
      'Olga turned off the link',
      'Olga became the owner',
      'Reptor created the gym',
    ])
  })
})
