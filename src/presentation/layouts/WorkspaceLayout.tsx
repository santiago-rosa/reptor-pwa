import type { ReactNode } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { ModeSwitch, type AppMode } from '../components/ModeSwitch'
import { AppBrand } from '../components/AppBrand'
import { NoticeSlot } from '../components/NoticeSlot'
import { useAuthStore } from '../stores/authStore'
import { useProfileStore } from '../stores/profileStore'
import { useT } from '../i18n/useT'

export interface WorkspaceNavItem {
  to: string
  label: string
  icon: ReactNode
  /** Optional count next to the item, styled for the sidebar or the mobile bar */
  badge?: (place: 'sidebar' | 'mobile') => ReactNode
  /** Left out of the mobile bottom bar (it holds five at most); the page reaches it another way */
  sidebarOnly?: boolean
}

interface WorkspaceLayoutProps {
  mode: Exclude<AppMode, 'athlete'>
  gymId?: string
  brandTo: string
  nav: WorkspaceNavItem[]
  navLabel: string
  mobileNavLabel: string
  sidebarTestId: string
  /** Shown under the brand in the sidebar, e.g. the gym's name */
  subtitle?: string
}

/**
 * The desktop-first shell shared by Trainer Mode and a gym's environment (P36.3): a sidebar with
 * the brand, the mode switch, the section nav and the account; on phones a header and a bottom
 * nav. Pages render in a wide workspace.
 */
export function WorkspaceLayout({ mode, gymId, brandTo, nav, navLabel, mobileNavLabel, sidebarTestId, subtitle }: WorkspaceLayoutProps) {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const signOut = useAuthStore((s) => s.signOut)
  const authLoading = useAuthStore((s) => s.loading)
  const profile = useProfileStore((s) => s.profile)
  const t = useT()

  const displayName = profile?.fullName || user?.email || t.nav.trainerBadge

  const handleSignOut = async () => {
    await signOut()
    navigate('/', { replace: true })
  }

  return (
    <div className="min-h-screen bg-canvas text-fg">
      {/* Desktop sidebar */}
      <aside data-testid={sidebarTestId} className="hidden md:flex fixed inset-y-0 left-0 z-40 w-60 flex-col border-r border-line bg-surface">
        <div className="space-y-2 border-b border-line px-5 py-4">
          <div className="flex items-center justify-between gap-2">
            <AppBrand to={brandTo} size="lg" />
            <ModeSwitch current={mode} gymId={gymId} />
          </div>
          {subtitle && <p className="truncate text-sm font-semibold text-fg">{subtitle}</p>}
        </div>

        <nav aria-label={navLabel} className="flex-1 space-y-1 p-3">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                  isActive ? 'bg-blue-600/15 font-semibold text-blue-300' : 'text-muted hover:bg-raised hover:text-fg'
                }`
              }
            >
              {item.icon}
              <span className="flex-1">{item.label}</span>
              {item.badge?.('sidebar')}
            </NavLink>
          ))}
        </nav>

        <div className="space-y-2 border-t border-line p-3">
          {/* The account opens the Profile page (P31.1) */}
          <NavLink to="/profile" aria-label={t.profileMenu.openProfile} className="flex items-center gap-3 rounded-xl px-3 py-2 transition-colors hover:bg-raised">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600/20 text-xs font-bold text-blue-300">
              {displayName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-fg">{displayName}</p>
              {profile?.fullName && <p className="truncate text-xs text-subtle">{user?.email}</p>}
            </div>
          </NavLink>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            disabled={authLoading}
            className="w-full rounded-xl px-3 py-2 text-left text-sm text-red-300 transition-colors hover:bg-red-500/10 disabled:opacity-50"
          >
            {t.common.signOut}
          </button>
        </div>
      </aside>

      {/* Mobile header */}
      <header className="md:hidden sticky top-0 z-40 flex h-14 items-center justify-between gap-2 border-b border-line bg-surface/95 px-4 backdrop-blur">
        <div className="flex min-w-0 items-center gap-3">
          <AppBrand to={brandTo} />
          <ModeSwitch current={mode} gymId={gymId} />
        </div>
        <NavLink
          to="/profile"
          aria-label={t.profileMenu.openProfile}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600/20 text-xs font-bold text-blue-300 hover:bg-blue-600/30"
        >
          {displayName.charAt(0).toUpperCase()}
        </NavLink>
      </header>

      {/* Workspace */}
      <div className="pb-20 md:pb-0 md:pl-60">
        <main className="mx-auto w-full max-w-6xl px-4 py-6 md:px-8 md:py-8">
          <NoticeSlot shell="workspace" />
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav aria-label={mobileNavLabel} className="md:hidden fixed bottom-0 left-0 right-0 z-40 flex h-16 items-center justify-around border-t border-line bg-surface">
        {nav.filter((item) => !item.sidebarOnly).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center justify-center gap-1 py-1 text-xs transition-colors ${
                isActive ? 'font-medium text-blue-500' : 'text-muted hover:text-tertiary'
              }`
            }
          >
            <span className="relative">
              {item.icon}
              {item.badge?.('mobile')}
            </span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
