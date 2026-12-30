import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { usePaymentStore } from '../../stores/paymentStore'
import { useTrainerClientsStore } from '../../stores/trainerClientsStore'
import { FeeStatusText, PaymentSettingsForm } from '../../components/ClientPayments'
import { ClaimReview, PaymentForm } from '../../components/ClientCharges'
import { PaymentReminder } from '../../components/PaymentReminder'
import { PaymentHistory, PaymentStatTiles } from '../../components/PaymentStats'
import { paymentStats } from '@/domain/entities/PaymentStats'
import { chargeTitle, dayLabel, oldestOpenCharge, paymentGroups, type PaymentGroup, type PaymentRow } from '../../utils/clientPayments'
import { useCanRemind } from '../../hooks/useCanRemind'
import { useToday } from '../../hooks/useToday'
import { DEFAULT_CURRENCY } from '@/domain/entities/ClientPayments'
import { clientDisplayName } from '../../utils/clientRoster'
import { clientPaymentsPath } from '../../utils/clientDetail'
import { formatMoney } from '../../i18n/format'
import { useErrorText, useLanguage, useT } from '../../i18n/useT'

const GROUP_TONE: Record<PaymentGroup['kind'], string> = {
  overdue: 'text-red-300',
  waiting: 'text-blue-300',
  due: 'text-warning',
  paid: 'text-emerald-300',
  none: 'text-muted',
}

/**
 * The coach's Payments page: who's overdue, waiting for confirmation (P42.5), due and paid (P42.3), each with what they owe and a
 * way to record a payment, and the payment settings (P42.1).
 */
export function TrainerPaymentsPage() {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const today = useToday()
  const settings = usePaymentStore((s) => s.settings)
  const fees = usePaymentStore((s) => s.fees)
  const charges = usePaymentStore((s) => s.charges)
  const payments = usePaymentStore((s) => s.payments)
  const claims = usePaymentStore((s) => s.claims)
  const loaded = usePaymentStore((s) => s.loaded)
  const error = usePaymentStore((s) => s.error)
  const clients = useTrainerClientsStore((s) => s.clients)
  const clientsLoaded = useTrainerClientsStore((s) => s.hasFetched)

  useEffect(() => {
    void usePaymentStore.getState().fetch()
    void useTrainerClientsStore.getState().fetchClients()
  }, [])

  // Current links first, so a client who left and came back counts as current
  const roster = clients
    .filter((c) => c.clientId && c.status !== 'pending')
    .map((c) => ({ clientId: c.clientId!, name: clientDisplayName(c, language), former: c.status !== 'active' }))
    .sort((a, b) => Number(a.former) - Number(b.former) || a.name.localeCompare(b.name, language))
  const groups = paymentGroups(roster, { settings, fees, charges, payments, claims }, today)
  const stats = paymentStats(
    { settings, fees, charges, payments, claims, currentClientIds: new Set(roster.filter((c) => !c.former).map((c) => c.clientId)) },
    today
  )
  const currency = settings?.currency ?? DEFAULT_CURRENCY
  // Nothing to count until there's a fee or a charge; without the client list the figures would be wrong
  const hasStats = clientsLoaded && (stats.payingClients > 0 || charges.length > 0)
  const hasCurrent = roster.some((c) => !c.former)

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-fg">{t.payments.title}</h1>
        <p className="text-sm text-muted">{t.payments.subtitle}</p>
      </header>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          <span>{errorOf(error)}</span>
          <button
            type="button"
            onClick={() => void usePaymentStore.getState().fetch()}
            className="shrink-0 rounded-lg bg-red-500/20 px-3 py-1 text-xs font-semibold text-red-200 hover:bg-red-500/30"
          >
            {t.common.retry}
          </button>
        </div>
      )}

      {!loaded ? (
        !error && (
          <div className="flex justify-center py-12" aria-label={t.payments.loading}>
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
          </div>
        )
      ) : (
        <div className="space-y-6">
          {hasStats && <PaymentStatTiles stats={stats} currency={currency} />}
          <div className="grid gap-6 lg:grid-cols-5">
            <div className="space-y-6 lg:col-span-3">
              <section className="space-y-5" aria-labelledby="payment-groups-title">
                <h2 id="payment-groups-title" className="sr-only">
                  {t.payments.groupsTitle}
                </h2>
                {!hasCurrent && groups.every((g) => g.rows.length === 0) ? (
                  <p className="text-sm text-muted">{t.payments.feesEmpty}</p>
                ) : (
                  groups.filter((g) => g.rows.length > 0).map((g) => <GroupSection key={g.kind} group={g} />)
                )}
              </section>
              {hasStats && <PaymentHistory stats={stats} currency={currency} />}
            </div>
            <div className="lg:col-span-2">
              <PaymentSettingsForm settings={settings} />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function GroupSection({ group }: { group: PaymentGroup }) {
  const t = useT()
  const language = useLanguage()
  const currency = usePaymentStore((s) => s.settings?.currency ?? DEFAULT_CURRENCY)
  const id = `payment-group-${group.kind}`
  return (
    <section aria-labelledby={id} data-testid="payment-group" data-kind={group.kind} className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 id={id} className={`text-sm font-semibold uppercase tracking-wider ${GROUP_TONE[group.kind]}`}>
          {t.payments.groups[group.kind]}
        </h3>
        <p className="text-xs text-muted">
          {t.payments.groupCount(group.rows.length)}
          {group.total > 0 && <> · {t.payments.groupOwed(formatMoney(group.total, currency, language))}</>}
        </p>
      </div>
      <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
        {group.rows.map((row) => (
          <GroupRow key={row.clientId} row={row} />
        ))}
      </ul>
    </section>
  )
}

function GroupRow({ row }: { row: PaymentRow }) {
  const t = useT()
  const language = useLanguage()
  const today = useToday()
  const settings = usePaymentStore((s) => s.settings)
  const fees = usePaymentStore((s) => s.fees)
  const charges = usePaymentStore((s) => s.charges)
  const payments = usePaymentStore((s) => s.payments)
  const claims = usePaymentStore((s) => s.claims)
  // One panel at a time
  const [panel, setPanel] = useState<'record' | 'remind' | null>(null)
  const canRemind = useCanRemind(row.clientId)
  const currency = settings?.currency ?? DEFAULT_CURRENCY
  const { standing } = row
  const owes = standing.owed > 0
  const open = owes ? oldestOpenCharge(row.clientId, { settings, fees, charges, payments, claims }, today) : null
  const money = (amount: number) => formatMoney(amount, currency, language)
  const action = 'shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold'

  return (
    <li data-testid="payment-row" className="space-y-2 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-medium text-fg">{row.name}</span>
            {row.former && <span className="rounded-md bg-raised px-1.5 py-0.5 text-[10px] font-medium text-tertiary">{t.payments.former}</span>}
          </div>
          {owes && standing.oldestDue ? (
            <p className="text-xs text-muted">
              {standing.kind === 'overdue' ? t.payments.wasDue(dayLabel(standing.oldestDue, language)) : t.charges.due(dayLabel(standing.oldestDue, language))}
            </p>
          ) : (
            <FeeStatusText fee={fees[row.clientId]} settings={settings} />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {owes && (
            <span data-testid="row-owed" className={`text-sm font-semibold ${standing.kind === 'overdue' ? 'text-red-300' : 'text-warning'}`}>
              {money(standing.owed)}
            </span>
          )}
          {canRemind && panel !== 'remind' && (
            <button type="button" onClick={() => setPanel('remind')} className={`${action} text-blue-400 hover:bg-blue-500/10`}>
              {t.remind.button}
            </button>
          )}
          {open && panel !== 'record' && (
            <button type="button" onClick={() => setPanel('record')} className={`${action} bg-blue-600/15 text-blue-300 hover:bg-blue-600/25`}>
              {t.charges.record}
            </button>
          )}
          <Link to={clientPaymentsPath(row.clientId)} className={`${action} text-blue-400 hover:bg-blue-500/10`}>
            {standing.kind === 'none' && !row.former ? t.payments.setFee : t.payments.open}
          </Link>
        </div>
      </div>
      {open?.claim && <ClaimReview claim={open.claim} currency={currency} />}
      {panel === 'remind' && <PaymentReminder clientId={row.clientId} onDone={() => setPanel(null)} />}
      {open && panel === 'record' && (
        <div className="space-y-1">
          <p className="text-xs text-muted first-letter:uppercase">{t.payments.paysFor(chargeTitle(open.charge, language), money(open.left))}</p>
          <PaymentForm key={open.charge.id} charge={open.charge} left={open.left} currency={currency} onDone={() => setPanel(null)} />
        </div>
      )}
    </li>
  )
}
