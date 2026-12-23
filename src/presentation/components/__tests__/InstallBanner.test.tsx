import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, cleanup, within } from '@testing-library/react'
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

const ANDROID_CHROME = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36'
const WINDOWS_CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
const WINDOWS_FIREFOX = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:127.0) Gecko/20100101 Firefox/127.0'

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

  /** The numbered steps, as their visible text */
  const stepTexts = () => within(screen.getByTestId('install-instructions')).getAllByRole('listitem').map((li) => li.textContent ?? '')

  it('walks iPhone Safari through Share → Add to Home Screen → Add, saying where to look (P40.3)', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE)
    renderLayout()
    const [share, addToHome, add] = stepTexts()
    expect(share).toMatch(/share button .*square with an arrow pointing up.* at the bottom of the screen/i)
    // iOS 26 Safari hides Share behind ⋯
    expect(share).toMatch(/tap ⋯ first/i)
    expect(addToHome).toMatch(/scroll down and tap add to home screen/i)
    expect(add).toMatch(/open as web app on and tap add/i)
    // The browser's icons are drawn next to their names
    const steps = screen.getByTestId('install-instructions')
    expect(steps.querySelector('[data-icon="share"]')).not.toBeNull()
    expect(steps.querySelector('[data-icon="add"]')).not.toBeNull()
    expect(screen.queryByRole('button', { name: 'Install Reptor' })).not.toBeInTheDocument()
  })

  it('points Chrome on iPhone to Share in the address bar', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE_CHROME)
    renderLayout()
    const [share, addToHome] = stepTexts()
    expect(share).toMatch(/share button .* at the right end of the address bar/i)
    expect(addToHome).toMatch(/add to home screen/i)
    expect(screen.getByTestId('install-instructions')).not.toHaveTextContent(/open as web app/i)
  })

  it('warns on iPhone that the home-screen app asks to sign in again (P40.3)', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE)
    renderLayout()
    expect(screen.getByTestId('install-ios-note')).toHaveTextContent(/sign in once more/i)
    expect(screen.queryByTestId('install-pending-sync')).not.toBeInTheDocument()
  })

  it('asks to sync waiting workouts before installing on iPhone (P40.3)', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE)
    const syncPending = vi.fn().mockResolvedValue(2)
    useOfflineQueueStore.setState({ pendingSessions: [{ id: 's-1' }, { id: 's-2' }] as never, syncPending })
    renderLayout()
    const pending = screen.getByTestId('install-pending-sync')
    expect(pending).toHaveTextContent(/2 workouts are still waiting to sync/i)
    fireEvent.click(within(pending).getByRole('button', { name: 'Sync now' }))
    expect(syncPending).toHaveBeenCalledOnce()
  })

  it('gives Android Chrome menu steps when its one-tap prompt is missing (P40.3)', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ANDROID_CHROME)
    renderLayout()
    const [menu, install] = stepTexts()
    expect(menu).toMatch(/menu .*three dots.* at the top right/i)
    expect(install).toMatch(/install app or add to home screen/i)
    // No iPhone warning off iOS
    expect(screen.queryByTestId('install-ios-note')).not.toBeInTheDocument()
  })

  it('points desktop Chrome to the install icon in the address bar (P40.3)', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(WINDOWS_CHROME)
    renderWorkspace('/trainer/clients')
    const [icon, menu] = stepTexts()
    expect(icon).toMatch(/install icon .*right end of the address bar/i)
    expect(menu).toMatch(/install page as app/i)
    expect(screen.getByTestId('install-instructions').querySelector('[data-icon="install"]')).not.toBeNull()
  })

  it("tells desktop Firefox it can't install, and suggests another browser (P40.3)", () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(WINDOWS_FIREFOX)
    renderWorkspace('/trainer/clients')
    expect(screen.getByTestId('install-cannot')).toHaveTextContent(/can't install apps .* chrome, edge or safari/i)
    expect(screen.queryByTestId('install-instructions')).not.toBeInTheDocument()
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

  it('stays hidden where no way to install is known (jsdom names no browser)', () => {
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
