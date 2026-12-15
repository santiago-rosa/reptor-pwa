import type { ReactNode } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'
import { useProfileStore } from '../stores/profileStore'
import { useTrainerClientsStore } from '../stores/trainerClientsStore'
import { useT } from '../i18n/useT'
import type { Dictionary } from '../i18n/dictionaries/en'

interface NavItem {
  to: string
  /** Picks the label from the current dictionary */
  label: (t: Dictionary) => string
  icon: ReactNode
}

/** Workouts awaiting the coach's feedback (P30.2), shown on the Clients item. Hidden at zero. */
function PendingCount({ count, className }: { count: number; className: string }) {
  const t = useT()
  if (count === 0) return null
  return (
    <span aria-label={t.pendingFeedback.navCount(count)} className={className}>
      {count > 99 ? '99+' : count}
    </span>
  )
}

const iconClass = 'h-5 w-5 shrink-0'

const CLIENTS: NavItem = {
  to: '/trainer/clients',
  label: (t) => t.nav.clients,
  icon: (
    <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
    </svg>
  ),
}

const TEMPLATES: NavItem = {
  to: '/trainer/templates',
  label: (t) => t.nav.templates,
  icon: (
    <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
    </svg>
  ),
}

const ATHLETE: NavItem = {
  to: '/routines',
  label: (t) => t.nav.athlete,
  icon: (
    <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h8M8 7a2 2 0 11-4 0 2 2 0 014 0zm8 0a2 2 0 104 0 2 2 0 00-4 0zM4 17h16M4 12h16" />
    </svg>
  ),
}

const TRAINER_NAV = [CLIENTS, TEMPLATES]

export function TrainerLayout() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const signOut = useAuthStore((s) => s.signOut)
  const authLoading = useAuthStore((s) => s.loading)
  const profile = useProfileStore((s) => s.profile)
  const pendingCount = useTrainerClientsStore((s) => s.pendingReviews.length)
  const t = useT()

  const displayName = profile?.fullName || user?.email || t.nav.trainerBadge

  const handleSignOut = async () => {
    await signOut()
    navigate('/', { replace: true })
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      {/* Desktop sidebar */}
      <aside
        data-testid="trainer-sidebar"
        className="hidden md:flex fixed inset-y-0 left-0 z-40 w-60 flex-col border-r border-gray-800 bg-gray-900"
      >
        <div className="flex h-16 items-center gap-2 border-b border-gray-800 px-5">
          <span className="text-lg font-bold tracking-tight">Reptor</span>
          <span className="rounded-md bg-blue-600/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-blue-300">
            {t.nav.trainerBadge}
          </span>
        </div>

        <nav aria-label={t.nav.trainerNavigation} className="flex-1 space-y-1 p-3">
          {TRAINER_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                  isActive ? 'bg-blue-600/15 font-semibold text-blue-300' : 'text-gray-400 hover:bg-gray-800 hover:text-white'
                }`
              }
            >
              {item.icon}
              <span className="flex-1">{item.label(t)}</span>
              {item === CLIENTS && (
                <PendingCount count={pendingCount} className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-300" />
              )}
            </NavLink>
          ))}
        </nav>

        <div className="space-y-2 border-t border-gray-800 p-3">
          <NavLink
            to={ATHLETE.to}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-gray-400 transition-colors hover:bg-gray-800 hover:text-white"
          >
            {ATHLETE.icon}
            {t.nav.switchToAthlete}
          </NavLink>
          {/* The account opens the Profile page (P31.1) */}
          <NavLink
            to="/profile"
            aria-label={t.profileMenu.openProfile}
            className="flex items-center gap-3 rounded-xl px-3 py-2 transition-colors hover:bg-gray-800"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600/20 text-xs font-bold text-blue-300">
              {displayName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">{displayName}</p>
              {profile?.fullName && <p className="truncate text-xs text-gray-500">{user?.email}</p>}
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
      <header className="md:hidden sticky top-0 z-40 flex h-14 items-center justify-between border-b border-gray-800 bg-gray-900/95 px-4 backdrop-blur">
        <div className="flex items-center gap-2">
          <span className="text-base font-bold tracking-tight">Reptor</span>
          <span className="rounded-md bg-blue-600/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-blue-300">
            {t.nav.trainerBadge}
          </span>
        </div>
        <NavLink
          to="/profile"
          aria-label={t.profileMenu.openProfile}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600/20 text-xs font-bold text-blue-300 hover:bg-blue-600/30"
        >
          {displayName.charAt(0).toUpperCase()}
        </NavLink>
      </header>

      {/* Workspace */}
      <div className="pb-20 md:pb-0 md:pl-60">
        <main className="mx-auto w-full max-w-6xl px-4 py-6 md:px-8 md:py-8">
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav
        aria-label={t.nav.trainerMobileNavigation}
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 flex h-16 items-center justify-around border-t border-gray-800 bg-gray-900"
      >
        {[...TRAINER_NAV, ATHLETE].map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center justify-center gap-1 py-1 text-xs transition-colors ${
                isActive ? 'font-medium text-blue-500' : 'text-gray-400 hover:text-gray-300'
              }`
            }
          >
            <span className="relative">
              {item.icon}
              {item === CLIENTS && (
                <PendingCount
                  count={pendingCount}
                  className="absolute -right-2.5 -top-1.5 min-w-[1.1rem] rounded-full bg-amber-500 px-1 text-center text-[10px] font-bold leading-4 text-gray-950"
                />
              )}
            </span>
            <span>{item.label(t)}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
