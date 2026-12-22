import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { RequireAdmin } from '../../components/RequireAdmin'
import { AdminLayout } from '../../layouts/AdminLayout'
import { AdminOverviewPage } from '../admin/AdminOverviewPage'
import { AdminCoachDetailPage } from '../admin/AdminCoachDetailPage'
import { AdminGymsPage } from '../admin/AdminGymsPage'
import { useAdminStore } from '../../stores/adminStore'
import type { AdminOverview } from '@/domain/entities/AdminOverview'
import type { AdminCoach } from '@/domain/entities/AdminCoach'
import type { AdminCoachDetail } from '@/domain/entities/AdminCoachDetail'
import type { CoachSubscription } from '@/domain/entities/CoachSubscription'
import type { CoachInvite } from '@/domain/entities/CoachInvite'
import { localDate } from '../../utils/adminCoaches'

const overview: AdminOverview = {
  totalUsers: 1234, totalCoaches: 2, activeLinks: 5, pendingInvites: 1,
  signupsLast7Days: 3, workoutsLast7Days: 20, activeAthletesLast7Days: 6,
}

const renderAt = (path = '/admin') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<RequireAdmin />}>
          <Route element={<AdminLayout />}>
            <Route path="/admin" element={<AdminOverviewPage />} />
            <Route path="/admin/coaches/:coachId" element={<AdminCoachDetailPage />} />
          </Route>
        </Route>
        <Route path="/routines" element={<div>Athlete home</div>} />
      </Routes>
    </MemoryRouter>
  )

// Coach requests (P35.1) and invites (P35.2) are loaded with the overview: never from the network here
beforeEach(() => {
  useAdminStore.setState({
    fetchCoachRequests: vi.fn().mockResolvedValue(undefined), coachRequests: null, coachRequestsError: null,
    fetchCoachInvites: vi.fn().mockResolvedValue(undefined), coachInvites: null, coachInvitesError: null,
  })
})

describe('admin mode (P33.1)', () => {
  beforeEach(() => {
    useAdminStore.setState({
      fetchOverview: vi.fn().mockResolvedValue(undefined),
      fetchCoaches: vi.fn().mockResolvedValue(undefined),
      fetchSubscriptions: vi.fn().mockResolvedValue(undefined),
    })
  })

  it('sends anyone who is not an admin back to the app', () => {
    useAdminStore.setState({ isAdmin: false })
    renderAt()
    expect(screen.getByText('Athlete home')).toBeInTheDocument()
    expect(useAdminStore.getState().fetchOverview).not.toHaveBeenCalled()
  })

  it('waits for the access check before deciding', () => {
    const checkAccess = vi.fn().mockReturnValue(new Promise(() => {}))
    useAdminStore.setState({ isAdmin: null, checkAccess })
    renderAt()
    expect(checkAccess).toHaveBeenCalled()
    expect(screen.getByLabelText('Loading')).toBeInTheDocument()
    expect(screen.queryByText('Athlete home')).not.toBeInTheDocument()
  })

  it('shows the admin the headline numbers and refreshes on demand', () => {
    useAdminStore.setState({ isAdmin: true, overview })
    renderAt()
    expect(useAdminStore.getState().fetchOverview).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument()
    const stats = screen.getAllByTestId('admin-stat')
    expect(stats).toHaveLength(7)
    expect(stats[0]).toHaveTextContent('Users1,234')
    expect(stats[2]).toHaveTextContent('Coached clients5')
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
    expect(useAdminStore.getState().fetchOverview).toHaveBeenCalledTimes(2)
    expect(useAdminStore.getState().fetchCoaches).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('link', { name: 'Back to the app' })).toHaveAttribute('href', '/routines')
  })

  it('shows an error when the overview fails', () => {
    useAdminStore.setState({ isAdmin: true, overview: null, error: 'Not allowed' })
    renderAt()
    expect(screen.getByRole('alert')).toBeInTheDocument()
  })
})

describe('admin coaches overview (P33.2)', () => {
  const today = new Date()
  const daysAgo = (n: number) => new Date(today.getTime() - n * 86_400_000).toISOString()
  const coaches: AdminCoach[] = [
    { id: 'a', email: 'ana@x.test', fullName: 'Ana Coach', signedUpAt: '2026-10-01T12:00:00Z', activeClients: 2, pendingInvites: 0, lastActivityAt: daysAgo(3), isTrainer: true, blocked: false },
    { id: 'b', email: 'bruno@x.test', fullName: null, signedUpAt: '2026-11-01T12:00:00Z', activeClients: 7, pendingInvites: 2, lastActivityAt: null, isTrainer: true, blocked: false },
    { id: 'c', email: 'carla@x.test', fullName: 'Carla', signedUpAt: '2026-12-01T12:00:00Z', activeClients: 0, pendingInvites: 1, lastActivityAt: daysAgo(0), isTrainer: true, blocked: false },
  ]
  const names = () => screen.getAllByTestId('admin-coach-row').map((r) => r.querySelector('td a')?.textContent)

  beforeEach(() => {
    useAdminStore.setState({
      isAdmin: true,
      overview,
      coaches,
      fetchOverview: vi.fn().mockResolvedValue(undefined),
      fetchCoaches: vi.fn().mockResolvedValue(undefined),
      fetchSubscriptions: vi.fn().mockResolvedValue(undefined),
    })
  })

  it('lists every coach, most recently active first, with clients, invites and activity', () => {
    renderAt()
    expect(useAdminStore.getState().fetchCoaches).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('heading', { name: 'Coaches' })).toBeInTheDocument()
    expect(screen.getByText('3 coaches')).toBeInTheDocument()
    expect(names()).toEqual(['Carla', 'Ana Coach', 'bruno@x.test'])
    const [carla, ana, bruno] = screen.getAllByTestId('admin-coach-row')
    expect(carla).toHaveTextContent('Today')
    expect(ana).toHaveTextContent('3 days ago')
    expect(bruno).toHaveTextContent('No activity yet')
    expect([...bruno!.querySelectorAll('td')].map((td) => td.textContent).slice(2, 4)).toEqual(['7', '2'])
    expect(ana).toHaveTextContent('ana@x.test')
  })

  it('links each coach to their detail page', () => {
    renderAt()
    expect(screen.getByRole('link', { name: 'Ana Coach' })).toHaveAttribute('href', '/admin/coaches/a')
  })

  it('sorts by a column and flips the direction on a second click', () => {
    renderAt()
    const clients = screen.getByRole('button', { name: /Clients/ })
    fireEvent.click(clients)
    expect(names()[0]).toBe('bruno@x.test')
    expect(clients.closest('th')).toHaveAttribute('aria-sort', 'descending')
    fireEvent.click(clients)
    expect(names()[0]).toBe('Carla')
    expect(clients.closest('th')).toHaveAttribute('aria-sort', 'ascending')
    fireEvent.click(screen.getByRole('button', { name: /Coach$/ }))
    expect(names()).toEqual(['Ana Coach', 'bruno@x.test', 'Carla'])
  })

  it('searches by name or email', () => {
    renderAt()
    const search = screen.getByRole('searchbox', { name: 'Search by name or email' })
    fireEvent.change(search, { target: { value: 'BRUNO@' } })
    expect(names()).toEqual(['bruno@x.test'])
    fireEvent.change(search, { target: { value: 'zzz' } })
    expect(screen.getByText('No coaches match your search')).toBeInTheDocument()
  })

  it('says so when there are no coaches, and shows a failed load', () => {
    useAdminStore.setState({ coaches: [], coachesError: null })
    const { unmount } = renderAt()
    expect(screen.getByText('No coaches yet')).toBeInTheDocument()
    unmount()
    useAdminStore.setState({ coaches: null, coachesError: 'Not allowed' })
    renderAt()
    expect(screen.getByRole('alert')).toBeInTheDocument()
  })
})

describe('admin coach detail (P33.3)', () => {
  const today = new Date()
  const daysAgo = (n: number) => new Date(today.getTime() - n * 86_400_000).toISOString()
  const detail: AdminCoachDetail = {
    coach: {
      id: 'k', email: 'kim@x.test', fullName: 'Kim Coach', isTrainer: true, signedUpAt: '2026-10-01T12:00:00Z',
      activeClients: 2, pendingInvites: 1, clientPlans: 4, templates: 3, planEditsLast30Days: 6, feedbackLast30Days: 5,
      lastActivityAt: daysAgo(1), blocked: false, isAdmin: false,
    },
    clients: [
      { id: 'c1', email: 'idle@x.test', fullName: null, linkedSince: '2026-11-01T12:00:00Z', workoutsLast30Days: 0, lastWorkoutAt: null },
      { id: 'c2', email: 'lu@x.test', fullName: 'Lu', linkedSince: '2026-11-15T12:00:00Z', workoutsLast30Days: 9, lastWorkoutAt: daysAgo(0) },
    ],
  }

  beforeEach(() => {
    useAdminStore.setState({
      isAdmin: true,
      coachDetail: { coachId: 'k', detail },
      coachDetailError: null,
      fetchCoachDetail: vi.fn().mockResolvedValue(undefined),
      fetchSubscriptions: vi.fn().mockResolvedValue(undefined),
    })
  })

  it('shows the coach, their numbers and their clients, most recent trainer first', () => {
    renderAt('/admin/coaches/k')
    expect(useAdminStore.getState().fetchCoachDetail).toHaveBeenCalledWith('k')
    expect(screen.getByRole('heading', { name: 'Kim Coach' })).toBeInTheDocument()
    expect(screen.getByText(/kim@x\.test · Signed up Oct 1, 2026/)).toBeInTheDocument()
    expect(screen.queryByText('Trainer Mode off')).not.toBeInTheDocument()
    const stats = screen.getAllByTestId('admin-coach-stat')
    expect(stats).toHaveLength(7)
    expect(stats[2]).toHaveTextContent('Plans for clients4')
    expect(stats[3]).toHaveTextContent('Templates3')
    expect(stats[5]).toHaveTextContent('Feedback given, 30 days5')
    expect(stats[6]).toHaveTextContent('Yesterday')
    const rows = screen.getAllByTestId('admin-client-row')
    expect(rows[0]).toHaveTextContent('Lu')
    expect(rows[0]).toHaveTextContent('Today')
    expect(rows[1]).toHaveTextContent('idle@x.test')
    expect(rows[1]).toHaveTextContent('No workouts yet')
    expect(screen.getByRole('link', { name: /All coaches/ })).toHaveAttribute('href', '/admin')
  })

  it('marks a coach who turned Trainer Mode off, and says when there are no clients', () => {
    useAdminStore.setState({ coachDetail: { coachId: 'k', detail: { coach: { ...detail.coach, isTrainer: false }, clients: [] } } })
    renderAt('/admin/coaches/k')
    expect(screen.getByText('Trainer Mode off')).toBeInTheDocument()
    expect(screen.getByText('No active clients')).toBeInTheDocument()
  })

  it('never shows another coach while this one loads', () => {
    renderAt('/admin/coaches/other')
    expect(screen.queryByText('Kim Coach')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Loading')).toBeInTheDocument()
  })

  it('says so for an account that does not exist, and shows a failed load', () => {
    useAdminStore.setState({ coachDetail: { coachId: 'gone', detail: null } })
    const { unmount } = renderAt('/admin/coaches/gone')
    expect(screen.getByText("This account doesn't exist anymore")).toBeInTheDocument()
    unmount()
    useAdminStore.setState({ coachDetail: null, coachDetailError: 'Not allowed' })
    renderAt('/admin/coaches/k')
    expect(screen.getByRole('alert')).toBeInTheDocument()
  })
})

describe('admin account actions (P33.5)', () => {
  const coach: AdminCoachDetail['coach'] = {
    id: 'k', email: 'kim@x.test', fullName: 'Kim Coach', isTrainer: true, signedUpAt: '2026-10-01T12:00:00Z',
    activeClients: 2, pendingInvites: 0, clientPlans: 1, templates: 0, planEditsLast30Days: 0, feedbackLast30Days: 0,
    lastActivityAt: null, blocked: false, isAdmin: false,
  }
  const show = (over: Partial<AdminCoachDetail['coach']> = {}) => {
    useAdminStore.setState({ coachDetail: { coachId: 'k', detail: { coach: { ...coach, ...over }, clients: [] } } })
    return renderAt('/admin/coaches/k')
  }

  beforeEach(() => {
    useAdminStore.setState({
      isAdmin: true,
      coachDetailError: null,
      fetchCoachDetail: vi.fn().mockResolvedValue(undefined),
      fetchSubscriptions: vi.fn().mockResolvedValue(undefined),
      setTrainerMode: vi.fn().mockResolvedValue(undefined),
      setAccountBlocked: vi.fn().mockResolvedValue(undefined),
    })
  })

  it('revokes Trainer Mode only after confirming, with what happens spelled out', async () => {
    show()
    const panel = screen.getByRole('region', { name: 'Account' })
    fireEvent.click(within(panel).getByRole('button', { name: 'Revoke Trainer Mode' }))
    expect(within(panel).getByText(/Their clients keep their plans and workouts/)).toBeInTheDocument()
    expect(useAdminStore.getState().setTrainerMode).not.toHaveBeenCalled()
    fireEvent.click(within(panel).getByRole('button', { name: 'Cancel' }))
    expect(within(panel).queryByText(/Their clients keep/)).not.toBeInTheDocument()
    fireEvent.click(within(panel).getByRole('button', { name: 'Revoke Trainer Mode' }))
    fireEvent.click(within(panel).getByRole('button', { name: 'Yes, revoke' }))
    await waitFor(() => expect(useAdminStore.getState().setTrainerMode).toHaveBeenCalledWith('k', false))
  })

  it('restores a revoked coach in one tap', async () => {
    show({ isTrainer: false })
    fireEvent.click(screen.getByRole('button', { name: 'Restore Trainer Mode' }))
    await waitFor(() => expect(useAdminStore.getState().setTrainerMode).toHaveBeenCalledWith('k', true))
  })

  it('blocks after confirming; a blocked account is marked and unblocks in one tap', async () => {
    const { unmount } = show()
    fireEvent.click(screen.getByRole('button', { name: 'Block account' }))
    expect(screen.getByText(/Nothing is deleted/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Yes, block' }))
    await waitFor(() => expect(useAdminStore.getState().setAccountBlocked).toHaveBeenCalledWith('k', true))
    unmount()
    show({ blocked: true })
    expect(screen.getByText('Blocked')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Unblock account' }))
    await waitFor(() => expect(useAdminStore.getState().setAccountBlocked).toHaveBeenCalledWith('k', false))
  })

  it('never offers to block an admin, and shows a refused action', async () => {
    const { unmount } = show({ isAdmin: true })
    expect(screen.queryByRole('button', { name: 'Block account' })).not.toBeInTheDocument()
    expect(screen.getByText(/admin account: it can't be blocked/)).toBeInTheDocument()
    unmount()
    useAdminStore.setState({ setTrainerMode: vi.fn().mockRejectedValue(new Error('Failed to change Trainer Mode: Not allowed')) })
    show({ isTrainer: false })
    fireEvent.click(screen.getByRole('button', { name: 'Restore Trainer Mode' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })
})

describe('admin payment status (P33.4)', () => {
  const day = (offset: number) => localDate(new Date(Date.now() + offset * 86_400_000))
  const sub = (coachId: string, over: Partial<CoachSubscription> = {}): CoachSubscription =>
    ({ coachId, plan: null, status: 'active', paidUntil: null, note: null, updatedAt: '2026-12-01T12:00:00Z', ...over })
  const coach = (id: string, fullName: string): AdminCoach =>
    ({ id, email: `${id}@x.test`, fullName, signedUpAt: '2026-10-01T12:00:00Z', activeClients: 1, pendingInvites: 0, lastActivityAt: null, isTrainer: true, blocked: false })

  beforeEach(() => {
    useAdminStore.setState({
      isAdmin: true,
      overview,
      coaches: [coach('paid', 'Paid Coach'), coach('late', 'Late Coach'), coach('none', 'New Coach')],
      subscriptions: { paid: sub('paid', { paidUntil: day(10) }), late: sub('late', { paidUntil: day(-3) }) },
      fetchOverview: vi.fn().mockResolvedValue(undefined),
      fetchCoaches: vi.fn().mockResolvedValue(undefined),
      fetchSubscriptions: vi.fn().mockResolvedValue(undefined),
      fetchCoachDetail: vi.fn().mockResolvedValue(undefined),
    })
  })

  const rowOf = (name: string) => screen.getByRole('link', { name }).closest('tr') as HTMLElement
  const standing = (name: string) => rowOf(name).querySelector('[data-testid="payment-badge"]')?.getAttribute('data-standing')

  it('shows each coach\'s payment in the table, and filters to expired or unpaid', () => {
    renderAt()
    expect(useAdminStore.getState().fetchSubscriptions).toHaveBeenCalledTimes(1)
    expect(standing('Paid Coach')).toBe('ok')
    expect(rowOf('Paid Coach')).toHaveTextContent(/Active.*Paid until/)
    expect(standing('Late Coach')).toBe('expired')
    expect(rowOf('Late Coach')).toHaveTextContent('Expired')
    expect(standing('New Coach')).toBe('none')
    expect(rowOf('New Coach')).toHaveTextContent('No record')

    fireEvent.click(screen.getByRole('button', { name: 'Expired or unpaid (2)' }))
    expect(screen.queryByRole('link', { name: 'Paid Coach' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Late Coach' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'New Coach' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'All' }))
    expect(screen.getByRole('link', { name: 'Paid Coach' })).toBeInTheDocument()
  })

  it('says everyone is paid up when the filter is empty', () => {
    useAdminStore.setState({ coaches: [coach('paid', 'Paid Coach')] })
    renderAt()
    fireEvent.click(screen.getByRole('button', { name: 'Expired or unpaid (0)' }))
    expect(screen.getByText('Everyone is paid up')).toBeInTheDocument()
  })

  const detailOf = (id: string): AdminCoachDetail => ({
    coach: { id, email: `${id}@x.test`, fullName: 'Late Coach', isTrainer: true, signedUpAt: '2026-10-01T12:00:00Z',
      activeClients: 0, pendingInvites: 0, clientPlans: 0, templates: 0, planEditsLast30Days: 0, feedbackLast30Days: 0, lastActivityAt: null , blocked: false, isAdmin: false},
    clients: [],
  })

  it('shows the record on the coach page and saves an edit', async () => {
    useAdminStore.setState({
      coachDetail: { coachId: 'late', detail: detailOf('late') },
      subscriptions: { late: sub('late', { paidUntil: day(-3), plan: 'Monthly', note: 'Transfer pending' }) },
    })
    const saveSubscription = vi.fn().mockResolvedValue(undefined)
    useAdminStore.setState({ saveSubscription })
    renderAt('/admin/coaches/late')
    expect(useAdminStore.getState().fetchSubscriptions).toHaveBeenCalled()
    const panel = screen.getByRole('region', { name: 'Payment' })
    expect(panel).toHaveTextContent('Monthly')
    expect(panel).toHaveTextContent('Transfer pending')
    expect(panel).toHaveTextContent('Nothing is blocked')

    fireEvent.click(screen.getByRole('button', { name: 'Edit payment' }))
    expect(screen.getByLabelText('Plan')).toHaveValue('Monthly')
    fireEvent.change(screen.getByLabelText('Paid until'), { target: { value: '2027-01-31' } })
    fireEvent.change(screen.getByLabelText('Note (only you see it)'), { target: { value: 'Paid Jan' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await vi.waitFor(() => expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument())
    expect(saveSubscription).toHaveBeenCalledWith({ coachId: 'late', status: 'active', plan: 'Monthly', paidUntil: '2027-01-31', note: 'Paid Jan' })
  })

  it('offers to record a first payment, and keeps the form open with the error when a save fails', async () => {
    useAdminStore.setState({
      coachDetail: { coachId: 'none', detail: detailOf('none') },
      subscriptions: {},
      saveSubscription: vi.fn().mockRejectedValue(new Error('Not allowed')),
    })
    renderAt('/admin/coaches/none')
    expect(screen.getByRole('region', { name: 'Payment' })).toHaveTextContent('No record')
    fireEvent.click(screen.getByRole('button', { name: 'Record a payment' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })
})

describe('coach requests on the overview (P35.1)', () => {
  const requests = [
    { userId: 'u1', email: 'uma@x.test', fullName: 'Uma', requestedAt: '2026-12-16T10:00:00Z' },
    { userId: 'u2', email: 'leo@x.test', fullName: null, requestedAt: '2026-12-16T11:00:00Z' },
  ]

  beforeEach(() => {
    useAdminStore.setState({
      isAdmin: true,
      overview,
      fetchOverview: vi.fn().mockResolvedValue(undefined),
      fetchCoaches: vi.fn().mockResolvedValue(undefined),
      fetchSubscriptions: vi.fn().mockResolvedValue(undefined),
    })
  })

  it('lists pending requests and approves one', async () => {
    const decideCoachRequest = vi.fn().mockResolvedValue(undefined)
    useAdminStore.setState({ coachRequests: requests, decideCoachRequest })
    renderAt()
    expect(useAdminStore.getState().fetchCoachRequests).toHaveBeenCalledTimes(1)
    const section = screen.getByRole('region', { name: /coach requests/i })
    expect(within(section).getAllByRole('listitem')).toHaveLength(2)
    expect(within(section).getByText('Uma')).toBeInTheDocument()
    expect(within(section).getByText('leo@x.test')).toBeInTheDocument()
    fireEvent.click(within(section).getAllByRole('button', { name: 'Approve' })[0]!)
    await waitFor(() => expect(decideCoachRequest).toHaveBeenCalledWith('u1', true))
  })

  it('declines, and shows an error on the row when it fails', async () => {
    const decideCoachRequest = vi.fn().mockRejectedValue(new Error('Failed to answer the coach request: Not allowed'))
    useAdminStore.setState({ coachRequests: requests.slice(1), decideCoachRequest })
    renderAt()
    fireEvent.click(screen.getByRole('button', { name: 'Decline' }))
    await waitFor(() => expect(decideCoachRequest).toHaveBeenCalledWith('u2', false))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Decline' })).toBeEnabled()
  })

  it('is hidden when nobody is waiting', () => {
    useAdminStore.setState({ coachRequests: [] })
    renderAt()
    expect(screen.queryByRole('region', { name: /coach requests/i })).not.toBeInTheDocument()
  })
})

describe('admin gyms page (P36.1)', () => {
  const gyms = [
    { id: 'o1', name: 'Iron Gym', createdAt: '2026-12-17T10:00:00Z', owner: { id: 'u1', email: 'ana@x.test', fullName: 'Ana Owner' }, coaches: 3, members: 41 },
    { id: 'o2', name: 'Box Gym', createdAt: '2026-12-16T10:00:00Z', owner: null, coaches: 0, members: 0 },
  ]
  const renderGyms = () =>
    render(
      <MemoryRouter initialEntries={['/admin/gyms']}>
        <Routes>
          <Route element={<AdminLayout />}>
            <Route path="/admin/gyms" element={<AdminGymsPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    )

  beforeEach(() => {
    useAdminStore.setState({
      isAdmin: true,
      organizations: gyms,
      organizationsError: null,
      fetchOrganizations: vi.fn().mockResolvedValue(undefined),
      createOrganization: vi.fn().mockResolvedValue(undefined),
      setOrganizationOwner: vi.fn().mockResolvedValue(undefined),
    })
  })

  it('is in the admin nav and lists every gym with its owner and head counts', () => {
    renderGyms()
    expect(screen.getByRole('link', { name: 'Gyms' })).toHaveAttribute('href', '/admin/gyms')
    expect(useAdminStore.getState().fetchOrganizations).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('heading', { name: '2 gyms' })).toBeInTheDocument()
    const rows = screen.getAllByTestId('admin-gym-row')
    expect(rows[0]).toHaveTextContent('Iron Gym')
    expect(rows[0]).toHaveTextContent('Ana Owner')
    expect(rows[0]).toHaveTextContent('ana@x.test')
    expect(rows[0]).toHaveTextContent('41')
    expect(rows[1]).toHaveTextContent('No owner yet')
  })

  it('creates a gym with an owner email', async () => {
    renderGyms()
    fireEvent.change(screen.getByRole('textbox', { name: 'Gym name' }), { target: { value: 'Iron Gym' } })
    fireEvent.change(screen.getByRole('textbox', { name: "Owner's email (optional)" }), { target: { value: 'ana@x.test' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create gym' }))
    await waitFor(() => expect(useAdminStore.getState().createOrganization).toHaveBeenCalledWith({ name: 'Iron Gym', ownerEmail: 'ana@x.test' }))
  })

  it('shows why a gym could not be created', async () => {
    useAdminStore.setState({ createOrganization: vi.fn().mockRejectedValue(new Error('Failed to create the gym: No account with that email')) })
    renderGyms()
    fireEvent.click(screen.getByRole('button', { name: 'Create gym' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('They need to sign in once first')
  })

  it('links an owner later, and changes one with the consequence spelled out', async () => {
    renderGyms()
    const [iron, box] = screen.getAllByTestId('admin-gym-row')
    fireEvent.click(within(box!).getByRole('button', { name: 'Link owner' }))
    fireEvent.change(within(box!).getByRole('textbox', { name: "New owner's email" }), { target: { value: 'leo@x.test' } })
    fireEvent.click(within(box!).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(useAdminStore.getState().setOrganizationOwner).toHaveBeenCalledWith('o2', 'leo@x.test'))
    fireEvent.click(within(iron!).getByRole('button', { name: 'Change owner' }))
    expect(within(iron!).getByText('The current owner stays in the gym as a coach.')).toBeInTheDocument()
  })
})

describe('admin coach invites (P35.2)', () => {
  const invite = (over: Partial<CoachInvite>): CoachInvite => ({
    id: 'i1', code: 'ABCDEF123456', label: '@juan on IG', status: 'open',
    createdAt: '2026-12-22T10:00:00Z', expiresAt: '2027-01-05T10:00:00Z', closedAt: null, usedBy: null, ...over,
  })

  const showOverview = (invites: CoachInvite[], extra: Record<string, unknown> = {}) => {
    useAdminStore.setState({
      isAdmin: true, overview,
      fetchOverview: vi.fn(), fetchCoaches: vi.fn(), fetchSubscriptions: vi.fn(),
      coachInvites: invites, ...extra,
    })
    renderAt()
    return within(screen.getByRole('region', { name: 'Coach invites' }))
  }

  it('lists open links with their address and expiry, and closed ones with what happened', () => {
    const panel = showOverview([
      invite({}),
      invite({ id: 'i2', label: null, status: 'used', closedAt: '2026-12-21T10:00:00Z', usedBy: { id: 'u9', email: 'ana@x.test', fullName: 'Ana' } }),
      invite({ id: 'i3', status: 'revoked', closedAt: '2026-12-20T10:00:00Z' }),
    ])
    expect(useAdminStore.getState().fetchCoachInvites).toHaveBeenCalled()
    const open = within(screen.getByTestId('coach-invite-i1'))
    expect(open.getByText(`${window.location.origin}/coach/join/ABCDEF123456`)).toBeInTheDocument()
    expect(open.getByText(/^Expires /)).toBeInTheDocument()
    expect(open.getByRole('button', { name: 'Copy link' })).toBeInTheDocument()
    const used = within(screen.getByTestId('coach-invite-i2'))
    expect(used.getByText('No note')).toBeInTheDocument()
    expect(used.getByText(/^Used by Ana on /)).toBeInTheDocument()
    expect(used.queryByRole('button', { name: 'Copy link' })).not.toBeInTheDocument()
    expect(within(screen.getByTestId('coach-invite-i3')).getByText(/^Turned off /)).toBeInTheDocument()
    expect(panel.queryByText(/No links yet/)).not.toBeInTheDocument()
  })

  it('creates a link with the note and copies it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })
    const createCoachInvite = vi.fn().mockResolvedValue(invite({ code: 'NEWCODE00000' }))
    const panel = showOverview([], { createCoachInvite })
    expect(panel.getByText(/No links yet/)).toBeInTheDocument()
    fireEvent.change(panel.getByLabelText('Who is it for? (only you see this)'), { target: { value: '@ana' } })
    fireEvent.click(panel.getByRole('button', { name: 'Create link' }))
    await waitFor(() => expect(createCoachInvite).toHaveBeenCalledWith('@ana'))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/coach/join/NEWCODE00000`))
    expect(panel.getByLabelText('Who is it for? (only you see this)')).toHaveValue('')
  })

  it('turns a link off; a failure stays on its row', async () => {
    const revokeCoachInvite = vi.fn().mockRejectedValue(new Error('Coach invite not found or already used'))
    showOverview([invite({})], { revokeCoachInvite })
    fireEvent.click(screen.getByRole('button', { name: 'Turn off' }))
    await waitFor(() => expect(revokeCoachInvite).toHaveBeenCalledWith('i1'))
    expect(await within(screen.getByTestId('coach-invite-i1')).findByRole('alert')).toBeInTheDocument()
  })

  it('says when the list could not load', () => {
    const panel = showOverview([], { coachInvites: null, coachInvitesError: 'offline' })
    expect(panel.getByRole('alert')).toHaveTextContent("Couldn't load the coach invites.")
  })
})
