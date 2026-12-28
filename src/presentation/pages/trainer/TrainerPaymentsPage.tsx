import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { usePaymentStore } from '../../stores/paymentStore'
import { useTrainerClientsStore } from '../../stores/trainerClientsStore'
import { FeeStatusText, PaymentSettingsForm } from '../../components/ClientPayments'
import { ClientStandingBadge } from '../../components/ClientCharges'
import { standingFor } from '../../utils/clientPayments'
import { useToday } from '../../hooks/useToday'
import { DEFAULT_CURRENCY } from '@/domain/entities/ClientPayments'
import { clientDisplayName } from '../../utils/clientRoster'
import { clientPaymentsPath } from '../../utils/clientDetail'
import { useErrorText, useLanguage, useT } from '../../i18n/useT'

/**
 * The coach's Payments page (P42.1): payment settings, and each current client's fee with a link
 * to change it. Who's paid, due and overdue arrives with P42.3.
 */
export function TrainerPaymentsPage() {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const settings = usePaymentStore((s) => s.settings)
  const fees = usePaymentStore((s) => s.fees)
  const loaded = usePaymentStore((s) => s.loaded)
  const error = usePaymentStore((s) => s.error)
  const clients = useTrainerClientsStore((s) => s.clients)

  useEffect(() => {
    void usePaymentStore.getState().fetch()
    void useTrainerClientsStore.getState().fetchClients()
  }, [])

  const current = clients
    .filter((c) => c.status === 'active' && c.clientId)
    .sort((a, b) => clientDisplayName(a, language).localeCompare(clientDisplayName(b, language), language))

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
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <PaymentSettingsForm settings={settings} />
          </div>
          <section className="space-y-3 lg:col-span-2" aria-labelledby="client-fees-title">
            <div>
              <h2 id="client-fees-title" className="text-sm font-semibold uppercase tracking-wider text-muted">
                {t.payments.feesTitle}
              </h2>
              <p className="text-xs text-subtle">{t.payments.feesHint}</p>
            </div>
            {current.length === 0 ? (
              <p className="text-sm text-muted">{t.payments.feesEmpty}</p>
            ) : (
              <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
                {current.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-fg">{clientDisplayName(c, language)}</div>
                      <FeeStatusText fee={fees[c.clientId!]} settings={settings} />
                    </div>
                    <RowStanding clientId={c.clientId!} />
                    <Link
                      to={clientPaymentsPath(c.clientId!)}
                      className="shrink-0 text-xs font-semibold text-blue-400 hover:text-blue-300"
                    >
                      {fees[c.clientId!] ? t.payments.changeFee : t.payments.setFee}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  )
}

/** The client's standing next to their fee; "No fee" and "Paused" are already in the fee line */
function RowStanding({ clientId }: { clientId: string }) {
  const settings = usePaymentStore((s) => s.settings)
  const fees = usePaymentStore((s) => s.fees)
  const charges = usePaymentStore((s) => s.charges)
  const payments = usePaymentStore((s) => s.payments)
  const today = useToday()
  const standing = standingFor(clientId, { settings, fees, charges, payments }, today)
  if (standing.kind === 'none' || standing.kind === 'paused') return null
  return <ClientStandingBadge standing={standing} currency={settings?.currency ?? DEFAULT_CURRENCY} />
}
