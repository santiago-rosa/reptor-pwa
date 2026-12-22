import { useEffect } from 'react'
import { useAdminStore } from '../../stores/adminStore'
import { AdminCoachesTable } from '../../components/AdminCoachesTable'
import { AdminCoachRequests } from '../../components/AdminCoachRequests'
import { AdminCoachInvites } from '../../components/AdminCoachInvites'
import type { AdminOverview } from '@/domain/entities/AdminOverview'
import { formatNumber } from '../../i18n/format'
import { useErrorText, useLanguage, useT } from '../../i18n/useT'

const STATS: (keyof AdminOverview)[] = [
  'totalUsers',
  'totalCoaches',
  'activeLinks',
  'pendingInvites',
  'signupsLast7Days',
  'workoutsLast7Days',
  'activeAthletesLast7Days',
]

const refreshAll = () => {
  const { fetchOverview, fetchCoaches, fetchSubscriptions, fetchCoachRequests, fetchCoachInvites } = useAdminStore.getState()
  void fetchCoachRequests()
  void fetchCoachInvites()
  void fetchOverview()
  void fetchCoaches()
  void fetchSubscriptions()
}

/**
 * `/admin` (P33.1, P33.2): coach requests waiting for an answer (P35.1), coach invite links (P35.2),
 * the whole app at a glance, then every coach.
 */
export function AdminOverviewPage() {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const overview = useAdminStore((s) => s.overview)
  const loading = useAdminStore((s) => s.loading)
  const error = useAdminStore((s) => s.error)
  const coaches = useAdminStore((s) => s.coaches)
  const coachesLoading = useAdminStore((s) => s.coachesLoading)
  const coachesError = useAdminStore((s) => s.coachesError)
  const subscriptions = useAdminStore((s) => s.subscriptions)
  const subscriptionsError = useAdminStore((s) => s.subscriptionsError)
  const coachRequests = useAdminStore((s) => s.coachRequests)
  const coachRequestsError = useAdminStore((s) => s.coachRequestsError)
  const coachInvites = useAdminStore((s) => s.coachInvites)
  const coachInvitesError = useAdminStore((s) => s.coachInvitesError)
  const busy = loading || coachesLoading

  useEffect(refreshAll, [])

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-fg">{t.admin.overviewTitle}</h1>
          <p className="text-sm text-muted">{t.admin.overviewSubtitle}</p>
        </div>
        <button
          type="button"
          onClick={refreshAll}
          disabled={busy}
          className="rounded-xl border border-line-strong px-4 py-2 text-sm font-semibold text-secondary hover:bg-raised disabled:opacity-50"
        >
          {busy ? t.admin.refreshing : t.admin.refresh}
        </button>
      </header>

      {coachRequestsError && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {errorOf(coachRequestsError)}
        </div>
      )}
      {coachRequests && <AdminCoachRequests requests={coachRequests} />}
      <AdminCoachInvites invites={coachInvites} loadError={coachInvitesError} />

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {errorOf(error)}
        </div>
      )}

      {overview ? (
        <dl className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {STATS.map((key) => (
            <div key={key} data-testid="admin-stat" className="rounded-2xl border border-line bg-surface p-4">
              <dt className="text-xs font-medium text-muted">{t.admin.stats[key]}</dt>
              <dd className="mt-1 text-3xl font-bold tabular-nums text-fg">{formatNumber(overview[key], language)}</dd>
            </div>
          ))}
        </dl>
      ) : (
        !error && (
          <div className="flex justify-center py-12" aria-label={t.shell.loading}>
            <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
          </div>
        )
      )}

      {coachesError && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {errorOf(coachesError)}
        </div>
      )}
      {subscriptionsError && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {errorOf(subscriptionsError)}
        </div>
      )}
      {coaches && <AdminCoachesTable coaches={coaches} subscriptions={subscriptions} />}
    </div>
  )
}
