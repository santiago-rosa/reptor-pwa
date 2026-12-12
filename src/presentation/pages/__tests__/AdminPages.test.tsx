import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { RequireAdmin } from '../../components/RequireAdmin'
import { AdminLayout } from '../../layouts/AdminLayout'
import { AdminOverviewPage } from '../admin/AdminOverviewPage'
import { useAdminStore } from '../../stores/adminStore'
import type { AdminOverview } from '@/domain/entities/AdminOverview'
import type { AdminCoach } from '@/domain/entities/AdminCoach'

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
          </Route>
        </Route>
        <Route path="/routines" element={<div>Athlete home</div>} />
      </Routes>
    </MemoryRouter>
  )

describe('admin mode (P33.1)', () => {
  beforeEach(() => {
    useAdminStore.setState({
      fetchOverview: vi.fn().mockResolvedValue(undefined),
      fetchCoaches: vi.fn().mockResolvedValue(undefined),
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
    { id: 'a', email: 'ana@x.test', fullName: 'Ana Coach', signedUpAt: '2026-10-01T12:00:00Z', activeClients: 2, pendingInvites: 0, lastActivityAt: daysAgo(3) },
    { id: 'b', email: 'bruno@x.test', fullName: null, signedUpAt: '2026-11-01T12:00:00Z', activeClients: 7, pendingInvites: 2, lastActivityAt: null },
    { id: 'c', email: 'carla@x.test', fullName: 'Carla', signedUpAt: '2026-12-01T12:00:00Z', activeClients: 0, pendingInvites: 1, lastActivityAt: daysAgo(0) },
  ]
  const names = () => screen.getAllByTestId('admin-coach-row').map((r) => r.querySelector('td div')?.textContent)

  beforeEach(() => {
    useAdminStore.setState({
      isAdmin: true,
      overview,
      coaches,
      fetchOverview: vi.fn().mockResolvedValue(undefined),
      fetchCoaches: vi.fn().mockResolvedValue(undefined),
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
