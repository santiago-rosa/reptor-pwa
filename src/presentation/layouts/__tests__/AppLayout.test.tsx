import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { useProfileStore } from '../../stores/profileStore'
import { AppLayout } from '../AppLayout'
import { useWorkoutSessionStore } from '../../stores/workoutSessionStore'
import { useOfflineQueueStore } from '../../stores/offlineQueueStore'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'

const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

describe('AppLayout', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useWorkoutSessionStore.getState().discard()
    useOfflineQueueStore.setState({
      pendingSessions: [],
      isSyncing: false,
      syncError: null,
      syncPending: vi.fn().mockResolvedValue(0),
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows the Reptor mark in a title bar that links home (P34.5)', () => {
    render(
      <MemoryRouter initialEntries={['/history']}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/history" element={<div>History</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    )
    const header = screen.getByRole('banner')
    const brand = within(header).getByRole('link', { name: /Reptor/ })
    expect(brand).toHaveAttribute('href', '/routines')
    // No Beta tag in the title bar (2026-12-17): it crowded the title
    expect(within(header).queryByText('Beta')).not.toBeInTheDocument()
  })

  it('does not show resume workout banner when no session is active', () => {
    render(
      <MemoryRouter initialEntries={['/routines']}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/routines" element={<div>Routines Content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    )

    expect(screen.queryByTestId('resume-workout-banner')).not.toBeInTheDocument()
  })

  it('shows resume workout banner when a session is active and navigates to /session on click', () => {
    useWorkoutSessionStore.getState().startEmpty('Upper Body')

    render(
      <MemoryRouter initialEntries={['/routines']}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/routines" element={<div>Routines Content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    )

    const banner = screen.getByTestId('resume-workout-banner')
    expect(banner).toBeInTheDocument()
    expect(banner).toHaveTextContent('Upper Body')

    fireEvent.click(screen.getByRole('button', { name: /resume/i }))
    expect(mockNavigate).toHaveBeenCalledWith('/session')
  })

  it('shows offline mode banner with pending count when offline', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const pendingSession: WorkoutSession = {
      id: 'q-1',
      title: 'Offline Push',
      startedAt: '2026-11-28T10:00:00Z',
      finishedAt: '2026-11-28T10:45:00Z',
      exercises: [],
    }
    useOfflineQueueStore.setState({ pendingSessions: [pendingSession] })

    render(
      <MemoryRouter initialEntries={['/routines']}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/routines" element={<div>Routines Content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    )

    const banner = screen.getByTestId('offline-sync-banner')
    expect(banner).toHaveTextContent('Offline mode · 1 workout pending sync')
  })

  it('shows syncing progress banner when isSyncing is true', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    useOfflineQueueStore.setState({
      pendingSessions: [
        {
          id: 'q-1',
          title: 'Offline Push',
          startedAt: '2026-11-28T10:00:00Z',
          finishedAt: '2026-11-28T10:45:00Z',
          exercises: [],
        },
      ],
      isSyncing: true,
    })

    render(
      <MemoryRouter initialEntries={['/routines']}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/routines" element={<div>Routines Content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    )

    expect(screen.getByTestId('offline-sync-banner')).toHaveTextContent('Syncing 1 workout...')
  })

  it('shows Sync now retry button when sync failed and triggers syncPending on click', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    const syncPending = vi.fn().mockResolvedValue(1)
    useOfflineQueueStore.setState({
      pendingSessions: [
        {
          id: 'q-1',
          title: 'Offline Push',
          startedAt: '2026-11-28T10:00:00Z',
          finishedAt: '2026-11-28T10:45:00Z',
          exercises: [],
        },
      ],
      isSyncing: false,
      syncError: 'Network timeout',
      syncPending,
    })

    render(
      <MemoryRouter initialEntries={['/routines']}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/routines" element={<div>Routines Content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    )

    const banner = screen.getByTestId('offline-sync-banner')
    expect(banner).toHaveTextContent('Sync failed (1 pending)')
    expect(banner).toHaveTextContent('Network timeout')

    fireEvent.click(screen.getByRole('button', { name: /sync now/i }))
    expect(syncPending).toHaveBeenCalledTimes(1)
  })

  describe('mode switch (P31.2)', () => {
    const renderAt = (path: string) =>
      render(
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="*" element={<div>Page</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      )
    const coach = { id: 'u-1', email: 'c@x.test', fullName: 'Coach', isTrainer: true }

    afterEach(() => {
      sessionStorage.clear()
      useProfileStore.setState({ profile: null })
    })

    it('shows coaches which mode they are in, and switches to Trainer Mode from the dropdown', () => {
      useProfileStore.setState({ profile: coach })
      renderAt('/routines')
      const switcher = screen.getByRole('navigation', { name: 'Mode' })
      fireEvent.click(within(switcher).getByRole('button', { name: 'Mode: Athlete. Change mode' }))
      expect(within(switcher).getByRole('button', { name: 'Athlete' })).toHaveAttribute('aria-current', 'page')
      fireEvent.click(within(switcher).getByRole('button', { name: 'Trainer' }))
      expect(mockNavigate).toHaveBeenCalledWith('/trainer/clients')
    })

    it('is not shown to athletes who are not coaches', () => {
      useProfileStore.setState({ profile: { ...coach, isTrainer: false } })
      renderAt('/routines')
      expect(screen.queryByRole('navigation', { name: 'Mode' })).not.toBeInTheDocument()
    })

    it('remembers the last athlete page to come back to, but not Profile', () => {
      const { unmount } = renderAt('/history/abc')
      expect(sessionStorage.getItem('reptor:last-athlete-path')).toBe('/history/abc')
      unmount()
      renderAt('/profile')
      expect(sessionStorage.getItem('reptor:last-athlete-path')).toBe('/history/abc')
    })
  })
})
