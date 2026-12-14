import { useState, type FormEvent } from 'react'
import {
  PAYMENT_NOTE_MAX,
  PAYMENT_PLAN_MAX,
  SUBSCRIPTION_STATUSES,
  paymentStanding,
  type CoachSubscription,
  type SubscriptionStatus,
} from '@/domain/entities/CoachSubscription'
import { useAdminStore } from '../stores/adminStore'
import { formatDate } from '../i18n/format'
import type { Language } from '../i18n/languages'
import { useErrorText, useLanguage, useT } from '../i18n/useT'

/** A `YYYY-MM-DD` date as a short local date (no time-zone shift) */
const formatDay = (day: string, language: Language) => formatDate(`${day}T00:00:00`, language)

const TONE = {
  none: 'bg-gray-800 text-gray-300',
  ok: 'bg-emerald-500/15 text-emerald-300',
  expired: 'bg-red-500/15 text-red-300',
} as const

/** Status badge and paid-until line (P33.4): green when fine, red when expired, grey with no record. */
export function PaymentBadge({ subscription, today }: { subscription: CoachSubscription | undefined; today: string }) {
  const t = useT()
  const language = useLanguage()
  const standing = paymentStanding(subscription, today)
  const until = subscription?.paidUntil
  return (
    <div data-testid="payment-badge" data-standing={standing}>
      <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${TONE[standing]}`}>
        {subscription ? t.admin.payment.status[subscription.status] : t.admin.payment.noRecord}
      </span>
      {until && (
        <div className={`mt-1 text-xs ${until < today ? 'text-red-300' : 'text-gray-400'}`}>
          {until < today ? t.admin.payment.expiredOn(formatDay(until, language)) : t.admin.payment.paidUntil(formatDay(until, language))}
        </div>
      )}
    </div>
  )
}

const inputClass =
  'w-full rounded-xl border border-gray-700 bg-gray-950 px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none'

/** The coach's payment record on the coach detail page, with the admin's edit form (P33.4). */
export function AdminPaymentPanel({ coachId, today }: { coachId: string; today: string }) {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const subscription = useAdminStore((s) => s.subscriptions?.[coachId])
  const loaded = useAdminStore((s) => s.subscriptions !== null)
  const loadError = useAdminStore((s) => s.subscriptionsError)
  const [editing, setEditing] = useState(false)

  return (
    <section className="space-y-3 rounded-2xl border border-gray-800 bg-gray-900 p-4" aria-labelledby="admin-payment-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <h2 id="admin-payment-title" className="text-lg font-semibold text-white">
            {t.admin.payment.title}
          </h2>
          {loaded && <PaymentBadge subscription={subscription} today={today} />}
        </div>
        {loaded && !editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="rounded-xl border border-gray-700 px-4 py-2 text-sm font-semibold text-gray-200 hover:bg-gray-800"
          >
            {subscription ? t.admin.payment.edit : t.admin.payment.set}
          </button>
        )}
      </div>

      {loadError && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {errorOf(loadError)}
        </div>
      )}

      {subscription && !editing && (
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          {subscription.plan && (
            <div>
              <dt className="text-xs text-gray-400">{t.admin.payment.plan}</dt>
              <dd className="text-white">{subscription.plan}</dd>
            </div>
          )}
          {subscription.note && (
            <div className="sm:col-span-2">
              <dt className="text-xs text-gray-400">{t.admin.payment.note}</dt>
              <dd className="whitespace-pre-wrap text-gray-200">{subscription.note}</dd>
            </div>
          )}
          <div className="text-xs text-gray-500 sm:col-span-2">
            {t.admin.payment.updated(formatDate(subscription.updatedAt, language))}
          </div>
        </dl>
      )}

      {editing && (
        <PaymentForm coachId={coachId} subscription={subscription} onDone={() => setEditing(false)} />
      )}
      <p className="text-xs text-gray-500">{t.admin.payment.notEnforced}</p>
    </section>
  )
}

function PaymentForm({
  coachId,
  subscription,
  onDone,
}: {
  coachId: string
  subscription: CoachSubscription | undefined
  onDone: () => void
}) {
  const t = useT()
  const errorOf = useErrorText()
  const [status, setStatus] = useState<SubscriptionStatus>(subscription?.status ?? 'active')
  const [plan, setPlan] = useState(subscription?.plan ?? '')
  const [paidUntil, setPaidUntil] = useState(subscription?.paidUntil ?? '')
  const [note, setNote] = useState(subscription?.note ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await useAdminStore.getState().saveSubscription({ coachId, status, plan, paidUntil: paidUntil || null, note })
      onDone()
    } catch (err) {
      setError(err)
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="grid gap-3 sm:grid-cols-2">
      <label className="space-y-1 text-xs text-gray-400">
        <span>{t.admin.payment.statusLabel}</span>
        <select value={status} onChange={(e) => setStatus(e.target.value as SubscriptionStatus)} className={inputClass}>
          {SUBSCRIPTION_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t.admin.payment.status[s]}
            </option>
          ))}
        </select>
      </label>
      <label className="space-y-1 text-xs text-gray-400">
        <span>{t.admin.payment.paidUntilLabel}</span>
        <input type="date" value={paidUntil} onChange={(e) => setPaidUntil(e.target.value)} className={inputClass} />
      </label>
      <label className="space-y-1 text-xs text-gray-400 sm:col-span-2">
        <span>{t.admin.payment.plan}</span>
        <input
          value={plan}
          onChange={(e) => setPlan(e.target.value)}
          maxLength={PAYMENT_PLAN_MAX}
          placeholder={t.admin.payment.planPlaceholder}
          className={inputClass}
        />
      </label>
      <label className="space-y-1 text-xs text-gray-400 sm:col-span-2">
        <span>{t.admin.payment.note}</span>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={PAYMENT_NOTE_MAX} rows={3} className={inputClass} />
      </label>
      {error != null && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200 sm:col-span-2">
          {errorOf(error)}
        </div>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
        >
          {saving ? t.admin.payment.saving : t.admin.payment.save}
        </button>
        <button
          type="button"
          onClick={onDone}
          disabled={saving}
          className="rounded-xl border border-gray-700 px-4 py-2 text-sm font-semibold text-gray-200 hover:bg-gray-800 disabled:opacity-50"
        >
          {t.admin.payment.cancel}
        </button>
      </div>
    </form>
  )
}
