import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { AdminCoachProfile } from '@/domain/entities/AdminCoachDetail'
import { useAdminStore } from '../../stores/adminStore'
import { formatDate, formatNumber } from '../../i18n/format'
import { useErrorText, useLanguage, useT } from '../../i18n/useT'
import { formatLastWorkout } from '../../utils/clientRoster'
import { coachDisplayName, formatLastActivity, localDate, sortCoachClients } from '../../utils/adminCoaches'
import { AdminPaymentPanel } from '../../components/AdminPayment'
import { AdminAccountActions } from '../../components/AdminAccountActions'

const COUNT_STATS = [
  'activeClients',
  'pendingInvites',
  'clientPlans',
  'templates',
  'planEditsLast30Days',
  'feedbackLast30Days',
] as const satisfies readonly (keyof AdminCoachProfile)[]

/** `/admin/coaches/:coachId` (P33.3): one coach's numbers and their active clients. Counts and dates only. */
export function AdminCoachDetailPage() {
  const { coachId = '' } = useParams()
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const entry = useAdminStore((s) => s.coachDetail)
  const loading = useAdminStore((s) => s.coachDetailLoading)
  const error = useAdminStore((s) => s.coachDetailError)
  const [now] = useState(() => new Date())

  const refresh = () => {
    const { fetchCoachDetail, fetchSubscriptions } = useAdminStore.getState()
    void fetchCoachDetail(coachId)
    void fetchSubscriptions()
  }
  useEffect(refresh, [coachId])

  const detail = entry?.coachId === coachId ? entry.detail : undefined
  const clients = useMemo(() => (detail ? sortCoachClients(detail.clients) : []), [detail])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/admin" className="text-sm text-muted hover:text-fg">
          ← {t.admin.allCoaches}
        </Link>
        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="rounded-xl border border-line-strong px-4 py-2 text-sm font-semibold text-secondary hover:bg-raised disabled:opacity-50"
        >
          {loading ? t.admin.refreshing : t.admin.refresh}
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {errorOf(error)}
        </div>
      )}

      {detail === null && (
        <p className="rounded-2xl border border-line bg-surface px-4 py-8 text-center text-sm text-muted">
          {t.admin.coachNotFound}
        </p>
      )}

      {detail === undefined && !error && (
        <div className="flex justify-center py-12" aria-label={t.shell.loading}>
          <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
        </div>
      )}

      {detail && (
        <>
          <header>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-fg">{coachDisplayName(detail.coach)}</h1>
              {!detail.coach.isTrainer && (
                <span className="rounded-md bg-raised px-2 py-0.5 text-xs font-medium text-tertiary">{t.admin.trainerModeOff}</span>
              )}
              {detail.coach.blocked && (
                <span className="rounded-md bg-red-500/15 px-2 py-0.5 text-xs font-medium text-red-400">{t.admin.blocked}</span>
              )}
            </div>
            <p className="text-sm text-muted">
              {detail.coach.email} · {t.admin.signedUpOn(formatDate(detail.coach.signedUpAt, language))}
            </p>
          </header>

          <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {COUNT_STATS.map((key) => (
              <div key={key} data-testid="admin-coach-stat" className="rounded-2xl border border-line bg-surface p-4">
                <dt className="text-xs font-medium text-muted">{t.admin.coachStats[key]}</dt>
                <dd className="mt-1 text-3xl font-bold tabular-nums text-fg">{formatNumber(detail.coach[key], language)}</dd>
              </div>
            ))}
            <div data-testid="admin-coach-stat" className="rounded-2xl border border-line bg-surface p-4" title={t.admin.lastActivityHint}>
              <dt className="text-xs font-medium text-muted">{t.admin.coachStats.lastActivityAt}</dt>
              <dd className="mt-2 text-lg font-semibold text-fg">{formatLastActivity(detail.coach.lastActivityAt, now, language)}</dd>
            </div>
          </dl>

          <AdminPaymentPanel coachId={coachId} today={localDate(now)} />

          <AdminAccountActions coach={detail.coach} />

          <section className="space-y-3" aria-labelledby="admin-coach-clients-title">
            <h2 id="admin-coach-clients-title" className="text-lg font-semibold text-fg">
              {t.admin.clientsTitle}
            </h2>
            {clients.length === 0 ? (
              <p className="rounded-2xl border border-line bg-surface px-4 py-8 text-center text-sm text-muted">
                {t.admin.noClients}
              </p>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="border-b border-line text-xs text-muted">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-medium">{t.admin.clientColumns.name}</th>
                      <th scope="col" className="px-4 py-3 font-medium">{t.admin.clientColumns.linkedSince}</th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">{t.admin.clientColumns.workoutsLast30Days}</th>
                      <th scope="col" className="px-4 py-3 font-medium">{t.admin.clientColumns.lastWorkoutAt}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {clients.map((c) => (
                      <tr key={c.id} data-testid="admin-client-row">
                        <td className="px-4 py-3">
                          <div className="font-medium text-fg">{coachDisplayName(c)}</div>
                          {c.fullName?.trim() && <div className="text-xs text-muted">{c.email}</div>}
                        </td>
                        <td className="px-4 py-3 text-tertiary">{formatDate(c.linkedSince, language)}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-fg">{formatNumber(c.workoutsLast30Days, language)}</td>
                        <td className={`px-4 py-3 ${c.lastWorkoutAt ? 'text-tertiary' : 'text-subtle'}`}>
                          {c.lastWorkoutAt ? formatLastWorkout(c.lastWorkoutAt, now, language) : t.admin.noWorkoutsYet}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
