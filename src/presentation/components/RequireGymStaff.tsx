import { useEffect } from 'react'
import { Navigate, Outlet, useParams } from 'react-router-dom'
import { useOrganizationStore } from '../stores/organizationStore'
import { useT } from '../i18n/useT'

/**
 * UI gate for `/gyms/:orgId/*` (P36.3): the gym's owner and coaches only; members and everyone
 * else go back to the app. The database is the real gate: it shows nothing of a gym to outsiders.
 */
export function RequireGymStaff() {
  const t = useT()
  const { orgId = '' } = useParams()
  const memberships = useOrganizationStore((s) => s.memberships)
  const error = useOrganizationStore((s) => s.error)
  const missing = memberships === null && !error

  // Opened straight from a link: the user's gyms aren't loaded yet in this session
  useEffect(() => {
    if (missing) void useOrganizationStore.getState().fetch()
  }, [missing])

  if (memberships === null) {
    if (error) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-canvas px-6 text-center">
          <p className="text-sm text-muted">{t.gymEnv.loadFailed}</p>
          <button
            type="button"
            onClick={() => void useOrganizationStore.getState().fetch()}
            className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
          >
            {t.gymEnv.retry}
          </button>
        </div>
      )
    }
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas" aria-label={t.shell.loading}>
        <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
      </div>
    )
  }

  const membership = memberships.find((m) => m.organization.id === orgId)
  if (!membership || membership.role === 'member') return <Navigate to="/routines" replace />
  return <Outlet />
}
