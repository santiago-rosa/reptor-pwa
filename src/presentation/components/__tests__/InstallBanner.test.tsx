import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { AppLayout } from '../../layouts/AppLayout'
import { ProfilePage } from '../../pages/ProfilePage'
import { useInstallPromptStore } from '../../stores/installPromptStore'
import { useOfflineQueueStore } from '../../stores/offlineQueueStore'
import { useWorkoutSessionStore } from '../../stores/workoutSessionStore'
import { useAuthStore } from '../../stores/authStore'
import { useProfileStore } from '../../stores/profileStore'
import { useTrainerConnectionsStore } from '../../stores/trainerConnectionsStore'
import { useAppUpdateStore } from '../../stores/appUpdateStore'
import { WorkspaceLayout } from '../../layouts/WorkspaceLayout'
import { INSTALL_SNOOZE_MS } from '../../utils/installPlatform'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

const IPHONE_CHROME = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0 Mobile/15E148 Safari/604.1'

const chromePrompt = (outcome: 'accepted' | 'dismissed' = 'accepted') =>
  ({ prompt: vi.fn().mockResolvedValue(undefined), userChoice: Promise.resolve({ outcome }) }) as never

/** The athlete app on its home page (Routines) unless told otherwise */
const renderLayout = (path = '/routines') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/routines" element={<div>Routines</div>} />
          <Route path="/history" element={<div>History page</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  )

/** A workspace shell (trainer or gym) on the given page */
const renderWorkspace = (path: string, mode: 'trainer' | 'gym' = 'trainer') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<WorkspaceLayout mode={mode} gymId="g-1" brandTo="/" nav={[]} navLabel="Nav" mobileNavLabel="Nav" sidebarTestId="sidebar" />}>
          <Route path="*" element={<div>Page</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  )

const banner = () => screen.queryByRole('region', { name: 'Install Reptor' })

describe('install prompt (P22.1)', () => {
  beforeEach(() => {
    localStorage.clear()
    useWorkoutSessionStore.getState().discard()
    useOfflineQueueStore.setState({ pendingSessions: [], isSyncing: false, syncError: null })
    useInstallPromptStore.setState({ deferredPrompt: null, dismissedAt: null, installed: false })
    useAppUpdateStore.setState({ ready: false, apply: null })
    useAuthStore.setState({ user: { id: 'u-1', email: 'me@example.com' }, loading: false })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    // jsdom has no matchMedia; tests that add one remove it
    delete (window as { matchMedia?: unknown }).matchMedia
  })

  it('offers one-tap install on Chrome', async () => {
    const prompt = chromePrompt()
    useInstallPromptStore.setState({ deferredPrompt: prompt })
    renderLayout()
    expect(banner()).toBeInTheDocument()
    expect(screen.queryByTestId('install-instructions')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Install Reptor' }))
    await waitFor(() => expect(banner()).not.toBeInTheDocument())
    expect((prompt as { prompt: ReturnType<typeof vi.fn> }).prompt).toHaveBeenCalledOnce()
    expect(useInstallPromptStore.getState().installed).toBe(true)
  })

  it('shows Share → Add to Home Screen steps on iPhone Safari', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE)
    renderLayout()
    const steps = screen.getByTestId('install-instructions')
    // iOS 26 Safari hides Share behind ⋯, and the action is below the first row
    expect(steps).toHaveTextContent(/⋯.*share/i)
    expect(steps).toHaveTextContent(/scroll down and choose add to home screen/i)
    expect(steps).toHaveTextContent(/open as web app/i)
    expect(screen.queryByRole('button', { name: 'Install Reptor' })).not.toBeInTheDocument()
  })

  it('points Chrome on iPhone to Share in the address bar', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE_CHROME)
    renderLayout()
    const steps = screen.getByTestId('install-instructions')
    expect(steps).toHaveTextContent(/share in the address bar/i)
    expect(steps).toHaveTextContent(/add to home screen/i)
    expect(steps).not.toHaveTextContent(/open as web app/i)
  })

  it("shows on the home page right after signing in, with no workout needed (P40.2)", () => {
    useInstallPromptStore.setState({ deferredPrompt: chromePrompt() })
    renderLayout('/routines')
    expect(banner()).toBeInTheDocument()
  })

  it('stays off the other athlete pages (P40.2)', () => {
    useInstallPromptStore.setState({ deferredPrompt: chromePrompt() })
    renderLayout('/history')
    expect(screen.getByText('History page')).toBeInTheDocument()
    expect(banner()).not.toBeInTheDocument()
  })

  it('"Not now" hides it for two weeks', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE)
    renderLayout()
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }))
    expect(banner()).not.toBeInTheDocument()
    cleanup()

    renderLayout()
    expect(banner()).not.toBeInTheDocument()
    cleanup()

    useInstallPromptStore.setState({ dismissedAt: Date.now() - INSTALL_SNOOZE_MS })
    renderLayout()
    expect(banner()).toBeInTheDocument()
  })

  it('never shows inside the installed app', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE)
    window.matchMedia = vi.fn((q: string) => ({ matches: q === '(display-mode: standalone)' })) as never
    renderLayout()
    expect(banner()).not.toBeInTheDocument()
  })

  it('steps aside while a new version is waiting, and comes back once it is gone (P40.1)', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE)
    useAppUpdateStore.setState({ ready: true, apply: vi.fn() })
    renderLayout()
    expect(banner()).not.toBeInTheDocument()
    cleanup()

    useAppUpdateStore.setState({ ready: false, apply: null })
    renderLayout()
    expect(banner()).toBeInTheDocument()
  })

  it("shows on the trainer and gym home pages, and nowhere else in them (P40.2)", () => {
    useInstallPromptStore.setState({ deferredPrompt: chromePrompt() })
    renderWorkspace('/trainer/clients')
    expect(banner()).toBeInTheDocument()
    cleanup()

    renderWorkspace('/gyms/g-1/overview', 'gym')
    expect(banner()).toBeInTheDocument()
    cleanup()

    renderWorkspace('/trainer/templates')
    expect(screen.getByText('Page')).toBeInTheDocument()
    expect(banner()).not.toBeInTheDocument()
    cleanup()

    renderWorkspace('/gyms/g-1/members', 'gym')
    expect(banner()).not.toBeInTheDocument()
  })

  it('"Not now" in one mode hides it in every mode (P40.2)', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE)
    renderWorkspace('/trainer/clients')
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }))
    cleanup()

    renderLayout('/routines')
    expect(banner()).not.toBeInTheDocument()
  })

  it('stays hidden where the browser cannot install (jsdom acts like desktop Firefox)', () => {
    renderLayout()
    expect(banner()).not.toBeInTheDocument()
  })

  describe('profile menu entry', () => {
    beforeEach(() => {
      useAuthStore.setState({ user: { id: 'u-1', email: 'me@example.com' }, loading: false })
      useProfileStore.setState({ profile: { id: 'u-1', email: 'me@example.com', fullName: 'Sam', isTrainer: false }, hasFetched: true, fetchCoachAccess: vi.fn().mockResolvedValue(undefined) })
      useTrainerConnectionsStore.setState({ trainers: [], pendingInvites: [], fetchConnections: vi.fn().mockResolvedValue(undefined) })
    })

    const renderMenu = () =>
      render(
        <MemoryRouter>
          <ProfilePage />
        </MemoryRouter>
      )

    it('is always available before installing, even after "Not now"', () => {
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE)
      useInstallPromptStore.setState({ dismissedAt: Date.now() })
      renderMenu()
      expect(screen.getByTestId('profile-install')).toHaveTextContent(/add to home screen/i)
      expect(screen.queryByRole('button', { name: 'Not now' })).not.toBeInTheDocument()
    })

    it('disappears once installed', () => {
      useInstallPromptStore.setState({ deferredPrompt: chromePrompt(), installed: true })
      renderMenu()
      expect(screen.queryByTestId('profile-install')).not.toBeInTheDocument()
    })
  })
})
