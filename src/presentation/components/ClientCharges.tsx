import { useState, type FormEvent } from 'react'
import {
  DEFAULT_CURRENCY,
  DEFAULT_GRACE_DAYS,
  CHARGE_DESCRIPTION_MAX,
  PAYMENT_METHODS,
  PAYMENT_NOTE_MAX,
  chargeStanding,
  newestChargesFirst,
  type ClientCharge,
  type ClientPayment,
  type ClientPaymentClaim,
  type ClientStanding,
  type PaymentMethod,
} from '@/domain/entities/ClientPayments'
import { usePaymentStore } from '../stores/paymentStore'
import { PaymentReminder } from './PaymentReminder'
import { useCanRemind } from '../hooks/useCanRemind'
import { useToday } from '../hooks/useToday'
import { CHARGE_TONE, chargeTitle, dayLabel } from '../utils/clientPayments'
import { useErrorText, useLanguage, useT } from '../i18n/useT'
import { formatMoney } from '../i18n/format'

const inputClass =
  'w-full rounded-xl border border-line-strong bg-canvas px-3 py-2 text-sm text-fg placeholder-subtle focus:border-blue-500 focus:outline-none'
const smallButton = 'rounded-lg px-2.5 py-1 text-xs font-semibold'

const STANDING_TONE: Record<ClientStanding['kind'], string> = {
  overdue: 'bg-red-500/15 text-red-300',
  waiting: 'bg-blue-500/15 text-blue-300',
  due: 'bg-amber-500/15 text-warning',
  paid: 'bg-emerald-500/15 text-emerald-300',
  paused: 'bg-raised text-tertiary',
  none: 'bg-raised text-tertiary',
}


/** A client's payment standing (P42.2): "Overdue · $40.000", "Due · …", "Paid up", "No fee"… */
export function ClientStandingBadge({ standing, currency }: { standing: ClientStanding; currency: string }) {
  const t = useT()
  const language = useLanguage()
  const owed = formatMoney(standing.owed, currency, language)
  const label =
    standing.kind === 'overdue' || standing.kind === 'waiting' || standing.kind === 'due'
      ? t.clientStanding[standing.kind](owed)
      : t.clientStanding[standing.kind]
  return (
    <span data-testid="client-standing" data-kind={standing.kind} className={`rounded-md px-2 py-0.5 text-xs font-medium ${STANDING_TONE[standing.kind]}`}>
      {label}
    </span>
  )
}

/** Records a new payment or edits one. `left`: the most this payment can be. */
export function PaymentForm({
  charge,
  payment,
  left,
  currency,
  onDone,
}: {
  charge: ClientCharge
  payment?: ClientPayment
  left: number
  currency: string
  onDone: () => void
}) {
  const t = useT()
  const errorOf = useErrorText()
  const today = useToday()
  const [amount, setAmount] = useState(String(payment?.amount ?? left))
  const [paidOn, setPaidOn] = useState(payment?.paidOn ?? today)
  const [method, setMethod] = useState<PaymentMethod>(payment?.method ?? 'transfer')
  const [note, setNote] = useState(payment?.note ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const id = payment?.id ?? charge.id

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    const input = { amount: amount.trim() === '' ? Number.NaN : Number(amount), paidOn, method, note }
    try {
      if (payment) await usePaymentStore.getState().updatePayment(payment.id, input, left)
      else await usePaymentStore.getState().recordPayment({ chargeId: charge.id, ...input }, left)
      onDone()
    } catch (err) {
      setError(err)
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="grid gap-2 rounded-xl border border-line bg-canvas/60 p-3 sm:grid-cols-4" aria-label={t.charges.record}>
      <label className="space-y-1 text-xs text-muted" htmlFor={`pay-amount-${id}`}>
        <span className="block">{t.charges.amount} ({currency})</span>
        <input
          id={`pay-amount-${id}`}
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className={inputClass}
        />
      </label>
      <label className="space-y-1 text-xs text-muted" htmlFor={`pay-date-${id}`}>
        <span className="block">{t.charges.paidOn}</span>
        <input id={`pay-date-${id}`} type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} className={inputClass} />
      </label>
      <label className="space-y-1 text-xs text-muted" htmlFor={`pay-method-${id}`}>
        <span className="block">{t.charges.method}</span>
        <select id={`pay-method-${id}`} value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} className={inputClass}>
          {PAYMENT_METHODS.map((m) => (
            <option key={m} value={m}>
              {t.charges.methods[m]}
            </option>
          ))}
        </select>
      </label>
      <label className="space-y-1 text-xs text-muted" htmlFor={`pay-note-${id}`}>
        <span className="block">{t.charges.note}</span>
        <input id={`pay-note-${id}`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={PAYMENT_NOTE_MAX} className={inputClass} />
      </label>
      {error !== null && (
        <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200 sm:col-span-4">
          {errorOf(error)}
        </div>
      )}
      <div className="flex gap-2 sm:col-span-4">
        <button type="submit" disabled={saving} className="rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50">
          {saving ? t.common.saving : t.charges.savePayment}
        </button>
        <button type="button" onClick={onDone} className="rounded-xl border border-line-strong px-3 py-1.5 text-xs font-semibold text-secondary hover:bg-raised">
          {t.common.cancel}
        </button>
      </div>
    </form>
  )
}

/** Asks once more before removing; shows the refusal if the store throws */
function ConfirmRemove({ label, question, onConfirm }: { label: string; question: string; onConfirm: () => Promise<void> }) {
  const t = useT()
  const errorOf = useErrorText()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className={`${smallButton} text-red-300 hover:bg-red-500/10`}>
        {label}
      </button>
    )
  }
  const confirm = async () => {
    setBusy(true)
    setError(null)
    try {
      await onConfirm()
    } catch (err) {
      setError(err)
      setBusy(false)
    }
  }
  return (
    <span className="flex flex-wrap items-center gap-2 text-xs text-muted">
      <span>{question}</span>
      <button type="button" disabled={busy} onClick={() => void confirm()} className={`${smallButton} bg-red-500/20 text-red-200 hover:bg-red-500/30`}>
        {t.charges.confirmRemove}
      </button>
      <button type="button" disabled={busy} onClick={() => setAsking(false)} className={`${smallButton} text-secondary hover:bg-raised`}>
        {t.common.cancel}
      </button>
      {error !== null && (
        <span role="alert" className="w-full text-red-300">
          {errorOf(error)}
        </span>
      )}
    </span>
  )
}

/** A client's "I paid", for the coach to confirm (it becomes a payment) or reject (P42.5) */
export function ClaimReview({ claim, currency }: { claim: ClientPaymentClaim; currency: string }) {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const decide = async (confirm: boolean) => {
    setBusy(true)
    setError(null)
    try {
      await usePaymentStore.getState().decideClaim(claim.id, confirm)
    } catch (err) {
      setError(err)
      setBusy(false)
    }
  }

  return (
    <div data-testid="claim" className="space-y-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs">
      <p className="text-fg">
        {t.claims.says(formatMoney(claim.amount, currency, language), dayLabel(claim.paidOn, language))}
        {claim.note && <span className="block text-muted">{claim.note}</span>}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy} onClick={() => void decide(true)} className={`${smallButton} bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-50`}>
          {t.claims.confirm}
        </button>
        <button type="button" disabled={busy} onClick={() => void decide(false)} className={`${smallButton} text-secondary hover:bg-raised disabled:opacity-50`}>
          {t.claims.reject}
        </button>
        {error !== null && (
          <span role="alert" className="w-full text-red-300">
            {errorOf(error)}
          </span>
        )}
      </div>
    </div>
  )
}

/** One charge with its payments and actions */
function ChargeRow({ charge, payments, currency, graceDays }: { charge: ClientCharge; payments: ClientPayment[]; currency: string; graceDays: number }) {
  const t = useT()
  const language = useLanguage()
  const today = useToday()
  const [form, setForm] = useState<'new' | string | null>(null)
  const claim = usePaymentStore((s) => s.claims?.find((k) => k.chargeId === charge.id && k.status === 'pending'))
  const own = payments.filter((p) => p.chargeId === charge.id).sort((a, b) => a.paidOn.localeCompare(b.paidOn))
  const standing = chargeStanding(charge, own, today, graceDays, claim ? [claim] : [])
  const money = (amount: number) => formatMoney(amount, currency, language)

  return (
    <li data-testid="charge" className="space-y-2 px-4 py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-semibold text-fg">
            <span className="first-letter:uppercase">{chargeTitle(charge, language)}</span>
            {charge.kind === 'extra' && <span className="rounded-md bg-raised px-1.5 py-0.5 text-[10px] font-medium text-tertiary">{t.charges.extraTag}</span>}
          </p>
          <p className="text-xs text-muted">
            {money(charge.amount)} · {t.charges.due(dayLabel(charge.dueDate, language))}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${CHARGE_TONE[standing.state]}`}>{t.charges.states[standing.state]}</span>
          {standing.partly && (
            <span className="text-xs text-muted">
              {t.charges.partly} · {t.charges.left(money(standing.left))}
            </span>
          )}
        </div>
      </div>

      {claim && standing.left > 0 && <ClaimReview claim={claim} currency={currency} />}

      {own.length > 0 && (
        <ul className="space-y-1">
          {own.map((p) =>
            form === p.id ? (
              <li key={p.id}>
                <PaymentForm
                  charge={charge}
                  payment={p}
                  left={standing.left + p.amount}
                  currency={currency}
                  onDone={() => setForm(null)}
                />
              </li>
            ) : (
              <li key={p.id} data-testid="payment" className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-canvas/60 px-3 py-2 text-xs">
                <span className="text-secondary">
                  <span className="font-semibold text-fg">{money(p.amount)}</span> ·{' '}
                  {t.charges.paymentLine(dayLabel(p.paidOn, language), t.charges.methods[p.method])}
                  {p.note && <span className="block text-muted">{p.note}</span>}
                </span>
                <span className="flex items-center gap-1">
                  <button type="button" onClick={() => setForm(p.id)} className={`${smallButton} text-blue-400 hover:bg-blue-500/10`}>
                    {t.charges.editPayment}
                  </button>
                  <ConfirmRemove
                    label={t.charges.removePayment}
                    question={t.charges.confirmRemovePayment}
                    onConfirm={() => usePaymentStore.getState().deletePayment(p.id)}
                  />
                </span>
              </li>
            )
          )}
        </ul>
      )}

      {form === 'new' ? (
        <PaymentForm charge={charge} left={standing.left} currency={currency} onDone={() => setForm(null)} />
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {standing.left > 0 && (
            <button type="button" onClick={() => setForm('new')} className={`${smallButton} bg-blue-600/15 text-blue-300 hover:bg-blue-600/25`}>
              {t.charges.record}
            </button>
          )}
          {own.length === 0 && (
            <ConfirmRemove
              label={t.charges.removeCharge}
              question={t.charges.confirmRemoveCharge}
              onConfirm={() => usePaymentStore.getState().deleteCharge(charge.id)}
            />
          )}
        </div>
      )}
    </li>
  )
}

/** A one-off charge for a current client (P42.4) */
function ExtraChargeForm({ clientId, currency, onDone }: { clientId: string; currency: string; onDone: () => void }) {
  const t = useT()
  const errorOf = useErrorText()
  const today = useToday()
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [dueDate, setDueDate] = useState(today)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await usePaymentStore.getState().addExtraCharge({
        clientId,
        description,
        amount: amount.trim() === '' ? Number.NaN : Number(amount),
        dueDate,
      })
      onDone()
    } catch (err) {
      setError(err)
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="grid gap-2 rounded-xl border border-line bg-surface p-3 sm:grid-cols-4" aria-label={t.charges.addExtra}>
      <label className="space-y-1 text-xs text-muted sm:col-span-2" htmlFor={`extra-description-${clientId}`}>
        <span className="block">{t.charges.extraDescription}</span>
        <input
          id={`extra-description-${clientId}`}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={CHARGE_DESCRIPTION_MAX}
          placeholder={t.charges.extraDescriptionPlaceholder}
          className={inputClass}
        />
      </label>
      <label className="space-y-1 text-xs text-muted" htmlFor={`extra-amount-${clientId}`}>
        <span className="block">{t.charges.amount} ({currency})</span>
        <input
          id={`extra-amount-${clientId}`}
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className={inputClass}
        />
      </label>
      <label className="space-y-1 text-xs text-muted" htmlFor={`extra-due-${clientId}`}>
        <span className="block">{t.charges.dueDate}</span>
        <input id={`extra-due-${clientId}`} type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputClass} />
      </label>
      {error !== null && (
        <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200 sm:col-span-4">
          {errorOf(error)}
        </div>
      )}
      <div className="flex gap-2 sm:col-span-4">
        <button type="submit" disabled={saving} className="rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50">
          {saving ? t.common.saving : t.charges.saveExtra}
        </button>
        <button type="button" onClick={onDone} className="rounded-xl border border-line-strong px-3 py-1.5 text-xs font-semibold text-secondary hover:bg-raised">
          {t.common.cancel}
        </button>
      </div>
    </form>
  )
}

/**
 * The client's charges, newest first, each with its payments (P42.2), and adding an extra charge
 * (P42.4) while they're a current client.
 */
export function ClientChargesList({ clientId, archived = false }: { clientId: string; archived?: boolean }) {
  const t = useT()
  const [adding, setAdding] = useState(false)
  const [reminding, setReminding] = useState(false)
  const canRemind = useCanRemind(clientId)
  const settings = usePaymentStore((s) => s.settings)
  const allCharges = usePaymentStore((s) => s.charges)
  const payments = usePaymentStore((s) => s.payments)
  const charges = newestChargesFirst(allCharges.filter((c) => c.clientId === clientId))
  const currency = settings?.currency ?? DEFAULT_CURRENCY
  const graceDays = settings?.graceDays ?? DEFAULT_GRACE_DAYS

  return (
    <section className="space-y-3" aria-labelledby="client-charges-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="client-charges-title" className="text-sm font-semibold uppercase tracking-wider text-muted">
          {t.charges.title}
        </h2>
        <div className="flex flex-wrap gap-2">
          {canRemind && !reminding && (
            <button type="button" onClick={() => setReminding(true)} className={`${smallButton} text-blue-400 hover:bg-blue-500/10`}>
              {t.remind.button}
            </button>
          )}
          {!archived && !adding && (
            <button type="button" onClick={() => setAdding(true)} className={`${smallButton} bg-blue-600/15 text-blue-300 hover:bg-blue-600/25`}>
              {t.charges.addExtra}
            </button>
          )}
        </div>
      </div>
      {reminding && <PaymentReminder clientId={clientId} onDone={() => setReminding(false)} />}
      {adding && <ExtraChargeForm clientId={clientId} currency={currency} onDone={() => setAdding(false)} />}
      {charges.length === 0 ? (
        <p className="text-sm text-muted">{t.charges.empty}</p>
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
          {charges.map((c) => (
            <ChargeRow key={c.id} charge={c} payments={payments} currency={currency} graceDays={graceDays} />
          ))}
        </ul>
      )}
    </section>
  )
}
