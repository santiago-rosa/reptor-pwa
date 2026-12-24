import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  DEFAULT_CURRENCY,
  DEFAULT_PAYMENT_SETTINGS,
  DUE_DAY_MAX,
  GRACE_DAYS_MAX,
  PAYMENT_ALIAS_MAX,
  PAYMENT_CURRENCIES,
  PAYMENT_HOLDER_MAX,
  PAYMENT_INSTRUCTIONS_MAX,
  feeState,
  monthStart,
  type ClientFee,
  type PaymentSettings,
} from '@/domain/entities/ClientPayments'
import { usePaymentStore } from '../stores/paymentStore'
import { useErrorText, useLanguage, useT } from '../i18n/useT'
import { currencyName, formatMoney } from '../i18n/format'

const inputClass =
  'w-full rounded-xl border border-line-strong bg-canvas px-3 py-2 text-sm text-fg placeholder-subtle focus:border-blue-500 focus:outline-none disabled:opacity-60'
const primaryButton =
  'rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50'
const secondaryButton =
  'rounded-xl border border-line-strong px-4 py-2 text-sm font-semibold text-secondary hover:bg-raised disabled:opacity-50'

const DUE_DAYS = Array.from({ length: DUE_DAY_MAX }, (_, i) => i + 1)

interface FieldProps {
  label: string
  hint?: string
  className?: string
  /** Renders the control with the id and description it must carry */
  children: (control: { id: string; 'aria-describedby'?: string }) => ReactNode
}

/** A label, its control and an optional hint read as the control's description */
function Field({ label, hint, className = '', children }: FieldProps) {
  const id = useId()
  const hintId = `${id}-hint`
  return (
    <div className={`space-y-1 text-xs text-muted ${className}`}>
      <label htmlFor={id} className="block">
        {label}
      </label>
      {children({ id, 'aria-describedby': hint ? hintId : undefined })}
      {hint && (
        <p id={hintId} className="text-subtle">
          {hint}
        </p>
      )}
    </div>
  )
}

/** '' stays null; anything else becomes a number for the use case to check */
const amountOrNull = (value: string): number | null => (value.trim() === '' ? null : Number(value))

/** "No fee", "Paused" or "$40.000 a month, due on the 10th" (P42.1) */
export function FeeStatusText({ fee, settings }: { fee: ClientFee | undefined; settings: PaymentSettings | null }) {
  const t = useT()
  const language = useLanguage()
  const state = feeState(fee, settings)
  const currency = settings?.currency ?? DEFAULT_CURRENCY
  const tone = state.kind === 'active' ? 'text-fg' : 'text-muted'
  return (
    <span data-testid="fee-status" data-state={state.kind} className={`text-sm ${tone}`}>
      {state.kind === 'none' && t.feeStatus.none}
      {state.kind === 'paused' && t.feeStatus.paused}
      {state.kind === 'active' && t.feeStatus.active(formatMoney(state.amount, currency, language), state.dueDay)}
    </span>
  )
}

/** How the coach gets paid and the defaults for every client's fee (P42.1) */
export function PaymentSettingsForm({ settings }: { settings: PaymentSettings | null }) {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const start = settings ?? DEFAULT_PAYMENT_SETTINGS
  const [currency, setCurrency] = useState(start.currency)
  const [alias, setAlias] = useState(start.paymentAlias ?? '')
  const [holder, setHolder] = useState(start.paymentHolder ?? '')
  const [instructions, setInstructions] = useState(start.paymentInstructions ?? '')
  const [defaultFee, setDefaultFee] = useState(start.defaultFee === null ? '' : String(start.defaultFee))
  const [dueDay, setDueDay] = useState(start.dueDay)
  const [graceDays, setGraceDays] = useState(String(start.graceDays))
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const currencies: string[] = PAYMENT_CURRENCIES.includes(currency as never) ? [...PAYMENT_CURRENCIES] : [currency, ...PAYMENT_CURRENCIES]

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setSaved(false)
    setError(null)
    try {
      await usePaymentStore.getState().saveSettings({
        currency,
        paymentAlias: alias,
        paymentHolder: holder,
        paymentInstructions: instructions,
        defaultFee: amountOrNull(defaultFee),
        dueDay,
        graceDays: graceDays.trim() === '' ? Number.NaN : Number(graceDays),
      })
      setSaved(true)
    } catch (err) {
      setError(err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-surface p-4" aria-labelledby="payment-settings-title">
      <div className="space-y-1">
        <h2 id="payment-settings-title" className="text-lg font-semibold text-fg">
          {t.payments.settingsTitle}
        </h2>
        <p className="text-xs text-subtle">{t.payments.settingsHint}</p>
      </div>
      <form onSubmit={(e) => void submit(e)} className="grid gap-3 sm:grid-cols-2">
        <Field label={t.payments.alias}>
          {(control) => (
            <input
              {...control}
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              maxLength={PAYMENT_ALIAS_MAX}
              placeholder={t.payments.aliasPlaceholder}
              className={inputClass}
            />
          )}
        </Field>
        <Field label={t.payments.holder}>
          {(control) => (
            <input
              {...control}
              value={holder}
              onChange={(e) => setHolder(e.target.value)}
              maxLength={PAYMENT_HOLDER_MAX}
              placeholder={t.payments.holderPlaceholder}
              className={inputClass}
            />
          )}
        </Field>
        <Field label={t.payments.instructions} className="sm:col-span-2">
          {(control) => (
            <textarea
              {...control}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              maxLength={PAYMENT_INSTRUCTIONS_MAX}
              rows={2}
              placeholder={t.payments.instructionsPlaceholder}
              className={inputClass}
            />
          )}
        </Field>
        <Field label={t.payments.currency}>
          {(control) => (
            <select
              {...control} value={currency} onChange={(e) => setCurrency(e.target.value)} className={inputClass}>
              {currencies.map((c) => (
                <option key={c} value={c}>
                  {c} · {currencyName(c, language)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t.payments.defaultFee} hint={t.payments.defaultFeeHint}>
          {(control) => (
            <input
              {...control}
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={defaultFee}
              onChange={(e) => setDefaultFee(e.target.value)}
              className={inputClass}
            />
          )}
        </Field>
        <Field label={t.payments.dueDay} hint={t.payments.dueDayHint}>
          {(control) => (
            <select
              {...control} value={dueDay} onChange={(e) => setDueDay(Number(e.target.value))} className={inputClass}>
              {DUE_DAYS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t.payments.graceDays} hint={t.payments.graceDaysHint}>
          {(control) => (
            <input
              {...control}
              type="number"
              inputMode="numeric"
              min="0"
              max={GRACE_DAYS_MAX}
              step="1"
              value={graceDays}
              onChange={(e) => setGraceDays(e.target.value)}
              className={inputClass}
            />
          )}
        </Field>
        {error !== null && (
          <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200 sm:col-span-2">
            {errorOf(error)}
          </div>
        )}
        <div className="flex items-center gap-3 sm:col-span-2">
          <button type="submit" disabled={saving} className={primaryButton}>
            {saving ? t.common.saving : t.payments.saveSettings}
          </button>
          {saved && (
            <span role="status" className="text-sm text-emerald-400">
              {t.payments.saved}
            </span>
          )}
        </div>
      </form>
    </section>
  )
}

/** One client's monthly fee, on the client page's Payments tab (P42.1) */
export function ClientFeePanel({ clientId, archived }: { clientId: string; archived: boolean }) {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const settings = usePaymentStore((s) => s.settings)
  const fee = usePaymentStore((s) => s.fees[clientId])
  const [amount, setAmount] = useState(fee?.amount == null ? '' : String(fee.amount))
  const [dueDay, setDueDay] = useState<number | null>(fee?.dueDay ?? null)
  const [startMonth, setStartMonth] = useState(() => (fee?.startMonth ?? monthStart(new Date())).slice(0, 7))
  const [paused, setPaused] = useState(fee?.paused ?? false)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const currency = settings?.currency ?? DEFAULT_CURRENCY
  const defaultDueDay = settings?.dueDay ?? DEFAULT_PAYMENT_SETTINGS.dueDay
  const defaultFee = settings?.defaultFee ?? null

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setSaved(false)
    setError(null)
    try {
      await action()
      setSaved(true)
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  const save = (e: FormEvent) => {
    e.preventDefault()
    void run(() =>
      usePaymentStore.getState().setFee({ clientId, amount: amountOrNull(amount), dueDay, startMonth: `${startMonth}-01`, paused })
    )
  }

  const remove = () =>
    void run(async () => {
      await usePaymentStore.getState().removeFee(clientId)
      setAmount('')
      setDueDay(null)
      setPaused(false)
    })

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-surface p-4" aria-labelledby="client-fee-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 id="client-fee-title" className="text-lg font-semibold text-fg">
            {t.clientFee.title}
          </h2>
          <FeeStatusText fee={fee} settings={settings} />
        </div>
        <Link to="/trainer/payments" className="text-xs text-blue-400 hover:text-blue-300">
          {t.clientFee.settingsLink}
        </Link>
      </div>

      {archived ? (
        <p role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-warning-strong">
          {t.clientFee.archived}
        </p>
      ) : (
        !fee && <p className="text-sm text-muted">{t.clientFee.noFee}</p>
      )}

      <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
        <Field label={t.clientFee.amount} hint={defaultFee === null ? t.clientFee.amountNeeded : t.clientFee.amountHint}>
          {(control) => (
            <input
              {...control}
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={archived}
              placeholder={defaultFee === null ? t.clientFee.amountNoDefault : t.clientFee.amountDefault(formatMoney(defaultFee, currency, language))}
              className={inputClass}
            />
          )}
        </Field>
        <Field label={t.clientFee.dueDay}>
          {(control) => (
            <select
              {...control}
              value={dueDay ?? ''}
              onChange={(e) => setDueDay(e.target.value === '' ? null : Number(e.target.value))}
              disabled={archived}
              className={inputClass}
            >
              <option value="">{t.clientFee.dueDayDefault(defaultDueDay)}</option>
              {DUE_DAYS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t.clientFee.startMonth}>
          {(control) => (
            <input
              {...control}
              type="month"
              required
              value={startMonth}
              onChange={(e) => setStartMonth(e.target.value)}
              disabled={archived}
              className={inputClass}
            />
          )}
        </Field>
        <div className="flex items-start gap-2 self-end text-sm text-fg">
          <input
            id="client-fee-paused"
            type="checkbox"
            checked={paused}
            onChange={(e) => setPaused(e.target.checked)}
            disabled={archived}
            aria-describedby="client-fee-paused-hint"
            className="mt-1"
          />
          <div>
            <label htmlFor="client-fee-paused">{t.clientFee.paused}</label>
            <p id="client-fee-paused-hint" className="text-xs text-subtle">
              {t.clientFee.pausedHint}
            </p>
          </div>
        </div>
        {error !== null && (
          <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200 sm:col-span-2">
            {errorOf(error)}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          {!archived && (
            <button type="submit" disabled={busy || (amount.trim() === '' && defaultFee === null && !paused)} className={primaryButton}>
              {busy ? t.common.saving : t.clientFee.save}
            </button>
          )}
          {fee && (
            <button type="button" onClick={remove} disabled={busy} className={secondaryButton}>
              {t.clientFee.remove}
            </button>
          )}
          {saved && (
            <span role="status" className="text-sm text-emerald-400">
              {t.clientFee.saved}
            </span>
          )}
        </div>
      </form>
    </section>
  )
}
