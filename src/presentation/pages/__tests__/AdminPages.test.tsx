import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { RequireAdmin } from '../../components/RequireAdmin'
import { AdminLayout } from '../../layouts/AdminLayout'
import { AdminOverviewPage } from '../admin/AdminOverviewPage'
import { useAdminStore } from '../../stores/adminStore'
import type { AdminOverview } from '@/domain/entities/AdminOverview'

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
    useAdminStore.setState({ fetchOverview: vi.fn().mockResolvedValue(undefined) })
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
    expect(screen.getByRole('link', { name: 'Back to the app' })).toHaveAttribute('href', '/routines')
  })

  it('shows an error when the overview fails', () => {
    useAdminStore.setState({ isAdmin: true, overview: null, error: 'Not allowed' })
    renderAt()
    expect(screen.getByRole('alert')).toBeInTheDocument()
  })
})
