import { useEffect, useState, type FormEvent } from 'react'
import { CLAIM_NOTE_MAX, type ChargeStanding, type MyCharge } from '@/domain/entities/ClientPayments'
import { useAuthStore } from '../stores/authStore'
import { useMyPaymentsStore } from '../stores/myPaymentsStore'
import { useToday } from '../hooks/useToday'
import { CHARGE_TONE, chargeTitle, dayLabel, myCoachCards, type MyCoachCard } from '../utils/clientPayments'
import { trainerLabel } from '../utils/trainerFormat'
import { formatMoney } from '../i18n/format'
import { useErrorText, useLanguage, useT } from '../i18n/useT'

const inputClass =
  'w-full rounded-xl border border-line-strong bg-canvas px-3 py-2 text-sm text-fg placeholder-subtle focus:border-blue-500 focus:outline-none'
const smallButton = 'rounded-lg px-2.5 py-1 text-xs font-semibold'

/**
 * What the client owes, one card per coach (P42.5), at the top of the routines page: each open or
 * upcoming charge with its state, "Pay now" (the coach's payment details, each with a copy button)
 * and "I paid" (a claim the coach confirms). Nothing shows without charges, or offline.
 */
export function MyPayments() {
  const t = useT()
  const today = useToday()
  const userId = useAuthStore((s) => s.user?.id ?? null)
  const charges = useMyPaymentsStore((s) => s.charges)
  const coaches = useMyPaymentsStore((s) => s.coaches)

  useEffect(() => {
    if (userId && navigator.onLine) void useMyPaymentsStore.getState().fetch()
  }, [userId])

  const cards = myCoachCards({ charges, coaches }, today)
  if (cards.length === 0) return null
  return (
    <section aria-label={t.myPayments.title} className="space-y-2">
      {cards.map((card) => (
        <CoachCard key={card.coach.coachId} card={card} />
      ))}
    </section>
  )
}

function CoachCard({ card }: { card: MyCoachCard }) {
  const t = useT()
  const language = useLanguage()
  const [paying, setPaying] = useState(false)
  const name = trainerLabel(card.coach.coachName, null, language)
  const money = (amount: number) => formatMoney(amount, card.coach.currency, language)
  const next = card.items[0]!
  const toPay = card.owed > 0 ? card.owed : next.standing.left

  return (
    <article data-testid="my-payment-card" aria-label={name} className="space-y-3 rounded-xl border border-line bg-surface p-4">
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium uppercase tracking-wider text-muted">{name}</p>
          <p className="text-lg font-semibold text-fg">{card.owed > 0 ? t.myPayments.owed(money(card.owed)) : t.myPayments.upcoming(money(toPay))}</p>
        </div>
        <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-medium ${CHARGE_TONE[card.state]}`}>{t.charges.states[card.state]}</span>
      </header>

      <ul className="space-y-2">
        {card.items.map(({ charge, standing }) => (
          <MyChargeRow key={charge.id} charge={charge} standing={standing} currency={card.coach.currency} />
        ))}
      </ul>

      {paying ? (
        <PayDetails card={card} name={name} amount={toPay} onClose={() => setPaying(false)} />
      ) : (
        <button
          type="button"
          onClick={() => setPaying(true)}
          className="w-full rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-500"
        >
          {t.myPayments.payNow}
        </button>
      )}
    </article>
  )
}

function MyChargeRow({ charge, standing, currency }: { charge: MyCharge; standing: ChargeStanding; currency: string }) {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const [claiming, setClaiming] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const money = (amount: number) => formatMoney(amount, currency, language)
  const claim = charge.claim

  const withdraw = async () => {
    setError(null)
    try {
      await useMyPaymentsStore.getState().withdraw(claim!.id)
    } catch (err) {
      setError(err)
    }
  }

  return (
    <li data-testid="my-charge" className="space-y-2 rounded-lg bg-canvas/60 px-3 py-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-medium text-fg first-letter:uppercase">{chargeTitle(charge, language)}</p>
          <p className="text-xs text-muted">
            {money(standing.left)} · {t.charges.due(dayLabel(charge.dueDate, language))}
            {standing.partly && <> · {t.charges.partly}</>}
          </p>
        </div>
        <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${CHARGE_TONE[standing.state]}`}>{t.charges.states[standing.state]}</span>
      </div>

      {claim?.status === 'pending' ? (
        <p className="flex flex-wrap items-center justify-between gap-2 text-xs text-blue-200">
          <span>{t.myPayments.claimPending(money(claim.amount), dayLabel(claim.paidOn, language))}</span>
          <button type="button" onClick={() => void withdraw()} className={`${smallButton} text-secondary hover:bg-raised`}>
            {t.myPayments.withdraw}
          </button>
        </p>
      ) : (
        <>
          {claim?.status === 'rejected' && <p className="text-xs text-warning">{t.myPayments.claimRejected(money(claim.amount))}</p>}
          {claiming ? (
            <ClaimForm charge={charge} left={standing.left} currency={currency} onDone={() => setClaiming(false)} />
          ) : (
            <button type="button" onClick={() => setClaiming(true)} className={`${smallButton} bg-blue-600/15 text-blue-300 hover:bg-blue-600/25`}>
              {t.myPayments.iPaid}
            </button>
          )}
        </>
      )}
      {error !== null && (
        <p role="alert" className="text-xs text-red-300">
          {errorOf(error)}
        </p>
      )}
    </li>
  )
}

function ClaimForm({ charge, left, currency, onDone }: { charge: MyCharge; left: number; currency: string; onDone: () => void }) {
  const t = useT()
  const errorOf = useErrorText()
  const today = useToday()
  const [amount, setAmount] = useState(String(left))
  const [paidOn, setPaidOn] = useState(today)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const id = charge.id

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await useMyPaymentsStore.getState().claim(
        { chargeId: charge.id, amount: amount.trim() === '' ? Number.NaN : Number(amount), paidOn, note },
        left
      )
      onDone()
    } catch (err) {
      setError(err)
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} aria-label={t.myPayments.iPaid} className="grid gap-2 sm:grid-cols-2">
      <label className="space-y-1 text-xs text-muted" htmlFor={`claim-amount-${id}`}>
        <span className="block">{t.charges.amount} ({currency})</span>
        <input
          id={`claim-amount-${id}`}
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className={inputClass}
        />
      </label>
      <label className="space-y-1 text-xs text-muted" htmlFor={`claim-date-${id}`}>
        <span className="block">{t.charges.paidOn}</span>
        <input id={`claim-date-${id}`} type="date" value={paidOn} max={today} onChange={(e) => setPaidOn(e.target.value)} className={inputClass} />
      </label>
      <label className="space-y-1 text-xs text-muted sm:col-span-2" htmlFor={`claim-note-${id}`}>
        <span className="block">{t.myPayments.claimNote}</span>
        <input id={`claim-note-${id}`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={CLAIM_NOTE_MAX} className={inputClass} />
      </label>
      {error !== null && (
        <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200 sm:col-span-2">
          {errorOf(error)}
        </div>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" disabled={saving} className="rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50">
          {saving ? t.common.saving : t.myPayments.sendClaim}
        </button>
        <button type="button" onClick={onDone} className="rounded-xl border border-line-strong px-3 py-1.5 text-xs font-semibold text-secondary hover:bg-raised">
          {t.common.cancel}
        </button>
      </div>
    </form>
  )
}

/** The coach's payment details and the amount, each with a copy button */
function PayDetails({ card, name, amount, onClose }: { card: MyCoachCard; name: string; amount: number; onClose: () => void }) {
  const t = useT()
  const language = useLanguage()
  const { paymentAlias, paymentHolder, paymentInstructions, currency } = card.coach

  return (
    <div data-testid="pay-details" className="space-y-3 rounded-lg border border-line bg-canvas/60 p-3">
      {paymentAlias ? (
        <dl className="space-y-2 text-sm">
          <CopyRow label={t.myPayments.payTo} value={paymentAlias} />
          {paymentHolder && (
            <div>
              <dt className="text-xs text-muted">{t.payments.holder}</dt>
              <dd className="text-fg">{paymentHolder}</dd>
            </div>
          )}
          <CopyRow label={t.myPayments.amountToPay} value={String(amount)} shown={formatMoney(amount, currency, language)} />
        </dl>
      ) : (
        !paymentInstructions && <p className="text-sm text-muted">{t.myPayments.noDetails(name)}</p>
      )}
      {paymentInstructions && <p className="whitespace-pre-line text-sm text-secondary">{paymentInstructions}</p>}
      <p className="text-xs text-muted">{t.myPayments.afterPaying}</p>
      <button type="button" onClick={onClose} className={`${smallButton} text-secondary hover:bg-raised`}>
        {t.myPayments.close}
      </button>
    </div>
  )
}

/** A value with a copy button; `shown` is what's displayed when it differs from what's copied */
function CopyRow({ label, value, shown }: { label: string; value: string; shown?: string }) {
  const t = useT()
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // No clipboard (an old browser or a denied permission): the value is on screen to copy by hand
    }
  }
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <dt className="text-xs text-muted">{label}</dt>
        <dd className="break-all font-mono text-fg">{shown ?? value}</dd>
      </div>
      <button
        type="button"
        onClick={() => void copy()}
        aria-label={`${t.myPayments.copy}: ${label}`}
        className={`${smallButton} shrink-0 bg-tint/10 text-fg hover:bg-tint/20`}
      >
        {copied ? t.myPayments.copied : t.myPayments.copy}
      </button>
    </div>
  )
}
