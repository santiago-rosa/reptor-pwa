import { Navigate, Outlet } from 'react-router-dom'
import { useProfileStore } from '../stores/profileStore'
import { useT } from '../i18n/useT'

/**
 * UI gate for `/trainer/*`. Data access is enforced by Supabase RLS; this only
 * keeps non-trainers out of screens that would be empty for them.
 */
export function RequireTrainer() {
  const t = useT()
  const profile = useProfileStore((s) => s.profile)
  const hasFetched = useProfileStore((s) => s.hasFetched)
  const error = useProfileStore((s) => s.error)

  if (profile?.isTrainer) return <Outlet />

  // Profile still loading (first visit, no cache yet)
  if (!profile && !hasFetched && !error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-950" aria-label={t.shell.loading}>
        <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
      </div>
    )
  }

  return <Navigate to="/routines" replace />
}
