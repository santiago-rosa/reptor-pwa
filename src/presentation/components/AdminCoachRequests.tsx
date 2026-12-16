import { useState } from 'react'
import type { CoachAccessRequest } from '@/domain/entities/CoachAccess'
import { useAdminStore } from '../stores/adminStore'
import { formatDate } from '../i18n/format'
import { useErrorText, useLanguage, useT } from '../i18n/useT'

function RequestRow({ request }: { request: CoachAccessRequest }) {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const decide = useAdminStore((s) => s.decideCoachRequest)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const answer = async (approve: boolean) => {
    setError(null)
    setBusy(true)
    try {
      await decide(request.userId, approve)
    } catch (err) {
      setError(err)
      setBusy(false)
    }
  }

  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-fg">{request.fullName || request.email}</p>
        <p className="truncate text-xs text-muted">
          {request.fullName ? `${request.email} · ` : ''}
          {t.coachRequests.requestedOn(formatDate(request.requestedAt, language))}
        </p>
        {error !== null && (
          <p role="alert" className="mt-1 text-xs text-red-400">
            {errorOf(error)}
          </p>
        )}
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => void answer(false)}
          disabled={busy}
          className="rounded-lg border border-line-strong px-3 py-1.5 text-sm font-semibold text-secondary hover:bg-raised disabled:opacity-50"
        >
          {t.coachRequests.decline}
        </button>
        <button
          type="button"
          onClick={() => void answer(true)}
          disabled={busy}
          className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
        >
          {t.coachRequests.approve}
        </button>
      </div>
    </li>
  )
}

/** Pending coach access requests on the admin overview (P35.1). Hidden when there are none. */
export function AdminCoachRequests({ requests }: { requests: CoachAccessRequest[] }) {
  const t = useT()
  if (requests.length === 0) return null
  return (
    <section aria-labelledby="coach-requests" className="rounded-2xl border border-amber-500/30 bg-surface">
      <header className="border-b border-line px-4 py-3">
        <h2 id="coach-requests" className="text-base font-semibold text-fg">
          {t.coachRequests.title} <span className="text-warning">({requests.length})</span>
        </h2>
        <p className="text-xs text-muted">{t.coachRequests.subtitle}</p>
      </header>
      <ul className="divide-y divide-line">
        {requests.map((r) => (
          <RequestRow key={r.userId} request={r} />
        ))}
      </ul>
    </section>
  )
}
