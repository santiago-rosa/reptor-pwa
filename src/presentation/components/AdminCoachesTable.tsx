import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { AdminCoach } from '@/domain/entities/AdminCoach'
import type { CoachSubscription } from '@/domain/entities/CoachSubscription'
import { PaymentBadge } from './AdminPayment'
import { formatDate, formatNumber } from '../i18n/format'
import { useLanguage, useT } from '../i18n/useT'
import {
  coachDisplayName,
  defaultDirection,
  filterCoaches,
  formatLastActivity,
  localDate,
  needsPayment,
  sortCoaches,
  type CoachRow,
  type CoachSortKey,
  type SortDirection,
} from '../utils/adminCoaches'

const COLUMNS: { key: CoachSortKey; numeric?: boolean }[] = [
  { key: 'name' },
  { key: 'signedUpAt' },
  { key: 'activeClients', numeric: true },
  { key: 'pendingInvites', numeric: true },
  { key: 'lastActivityAt' },
  { key: 'paidUntil' },
]

/** The admin's coaches overview (P33.2): search, sort, counts and dates only. A name opens the coach (P33.3). */
export function AdminCoachesTable({
  coaches,
  subscriptions,
}: {
  coaches: AdminCoach[]
  /** Payment records by coach id (P33.4); null until loaded, and then the payment column waits */
  subscriptions: Record<string, CoachSubscription> | null
}) {
  const t = useT()
  const language = useLanguage()
  const [query, setQuery] = useState('')
  const [sortKey, setSortKey] = useState<CoachSortKey>('lastActivityAt')
  const [direction, setDirection] = useState<SortDirection>('desc')
  const [onlyNeedsPayment, setOnlyNeedsPayment] = useState(false)
  const [now] = useState(() => new Date())
  const today = localDate(now)

  const rows = useMemo<CoachRow[]>(
    () => coaches.map((c) => ({ ...c, subscription: subscriptions?.[c.id] })),
    [coaches, subscriptions]
  )
  const unpaid = useMemo(() => (subscriptions ? needsPayment(rows, today) : []), [rows, subscriptions, today])
  const visible = useMemo(
    () => sortCoaches(filterCoaches(onlyNeedsPayment ? unpaid : rows, query), sortKey, direction),
    [rows, unpaid, onlyNeedsPayment, query, sortKey, direction]
  )

  const sortBy = (key: CoachSortKey) => {
    if (key === sortKey) {
      setDirection((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setDirection(defaultDirection(key))
    }
  }

  return (
    <section className="space-y-3" aria-labelledby="admin-coaches-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="admin-coaches-title" className="text-lg font-semibold text-fg">
            {t.admin.coachesTitle}
          </h2>
          <p className="text-xs text-muted">{t.admin.coachesCount(coaches.length)}</p>
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.admin.searchCoaches}
          aria-label={t.admin.searchCoaches}
          className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-fg placeholder-subtle focus:border-blue-500 focus:outline-none md:w-72"
        />
      </div>

      {subscriptions && (
        <div className="flex gap-2" role="group">
          {[false, true].map((only) => (
            <button
              key={String(only)}
              type="button"
              aria-pressed={onlyNeedsPayment === only}
              onClick={() => setOnlyNeedsPayment(only)}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                onlyNeedsPayment === only ? 'bg-blue-600 text-white' : 'bg-raised text-tertiary hover:bg-strong'
              }`}
            >
              {only ? t.admin.filterNeedsPayment(unpaid.length) : t.admin.filterAll}
            </button>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <p className="rounded-2xl border border-line bg-surface px-4 py-8 text-center text-sm text-muted">
          {coaches.length === 0 ? t.admin.noCoaches : onlyNeedsPayment && !query.trim() ? t.admin.noCoachesNeedPayment : t.admin.noCoachesMatch}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-line text-xs text-muted">
              <tr>
                {COLUMNS.map(({ key, numeric }) => {
                  const active = key === sortKey
                  return (
                    <th
                      key={key}
                      scope="col"
                      aria-sort={active ? (direction === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className={`px-4 py-3 font-medium ${numeric ? 'text-right' : ''}`}
                    >
                      <button
                        type="button"
                        onClick={() => sortBy(key)}
                        title={key === 'lastActivityAt' ? t.admin.lastActivityHint : undefined}
                        className={`inline-flex items-center gap-1 hover:text-fg ${active ? 'text-fg' : ''}`}
                      >
                        {t.admin.columns[key]}
                        <span aria-hidden="true" className="w-3 text-[10px]">
                          {active ? (direction === 'asc' ? '▲' : '▼') : ''}
                        </span>
                      </button>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visible.map((c) => (
                <tr key={c.id} data-testid="admin-coach-row">
                  <td className="px-4 py-3">
                    <Link to={`/admin/coaches/${c.id}`} className="font-medium text-fg hover:text-blue-300 hover:underline">
                      {coachDisplayName(c)}
                    </Link>
                    {!c.isTrainer && (
                      <span className="ml-2 rounded-md bg-raised px-1.5 py-0.5 text-xs font-medium text-tertiary">{t.admin.trainerModeOff}</span>
                    )}
                    {c.blocked && (
                      <span className="ml-2 rounded-md bg-red-500/15 px-1.5 py-0.5 text-xs font-medium text-red-400">{t.admin.blocked}</span>
                    )}
                    {c.fullName?.trim() && <div className="text-xs text-muted">{c.email}</div>}
                  </td>
                  <td className="px-4 py-3 text-tertiary">{formatDate(c.signedUpAt, language)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-fg">{formatNumber(c.activeClients, language)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-tertiary">{formatNumber(c.pendingInvites, language)}</td>
                  <td className={`px-4 py-3 ${c.lastActivityAt ? 'text-tertiary' : 'text-subtle'}`}>
                    {formatLastActivity(c.lastActivityAt, now, language)}
                  </td>
                  <td className="px-4 py-3">{subscriptions && <PaymentBadge subscription={c.subscription} today={today} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
