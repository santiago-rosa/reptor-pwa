import { useEffect } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { useAdminStore } from '../stores/adminStore'
import { useT } from '../i18n/useT'

/**
 * UI gate for `/admin` (P33.1). The real check is in the database: the admin RPCs refuse anyone
 * not in `app_admins`. This only keeps everyone else out of a screen that would fail for them.
 */
export function RequireAdmin() {
  const t = useT()
  const isAdmin = useAdminStore((s) => s.isAdmin)

  useEffect(() => {
    if (isAdmin === null) void useAdminStore.getState().checkAccess()
  }, [isAdmin])

  if (isAdmin) return <Outlet />
  if (isAdmin === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-950" aria-label={t.shell.loading}>
        <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
      </div>
    )
  }
  return <Navigate to="/routines" replace />
}
