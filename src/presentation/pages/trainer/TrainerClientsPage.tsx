import { useEffect, useMemo, useState } from 'react'
import { EmptyState } from '../../components/EmptyState'
import { InviteClientModal } from '../../components/InviteClientModal'
import { ClientCard } from '../../components/ClientCard'
import { PendingFeedbackList } from '../../components/PendingFeedbackList'
import { useTrainerClientsStore } from '../../stores/trainerClientsStore'
import { usePaymentStore } from '../../stores/paymentStore'
import { ClientStandingBadge } from '../../components/ClientCharges'
import { standingFor } from '../../utils/clientPayments'
import { useToday } from '../../hooks/useToday'
import { DEFAULT_CURRENCY } from '@/domain/entities/ClientPayments'
import { countByStatus, filterRoster, rosterTabs, type RosterTab } from '../../utils/clientRoster'
import { useErrorText, useLanguage, useT } from '../../i18n/useT'

export function TrainerClientsPage() {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const clients = useTrainerClientsStore((s) => s.clients)
  const stats = useTrainerClientsStore((s) => s.stats)
  const loading = useTrainerClientsStore((s) => s.loading)
  const error = useTrainerClientsStore((s) => s.error)
  const hasFetched = useTrainerClientsStore((s) => s.hasFetched)
  const archiveLink = useTrainerClientsStore((s) => s.archiveLink)
  const pendingReviews = useTrainerClientsStore((s) => s.pendingReviews)
  const paymentSettings = usePaymentStore((s) => s.settings)
  const fees = usePaymentStore((s) => s.fees)
  const charges = usePaymentStore((s) => s.charges)
  const payments = usePaymentStore((s) => s.payments)
  const claims = usePaymentStore((s) => s.claims)
  const paymentsLoaded = usePaymentStore((s) => s.loaded)
  const today = useToday()

  const [tab, setTab] = useState<RosterTab>('active')
  const [query, setQuery] = useState('')
  const [inviteOpen, setInviteOpen] = useState(false)

  // Always refresh on visit so newly accepted invites show up
  useEffect(() => {
    void useTrainerClientsStore.getState().fetchClients(true)
    // Each card's payment badge (P42.2); the roster never waits for it
    void usePaymentStore.getState().fetch()
  }, [])

  const counts = useMemo(() => countByStatus(clients), [clients])
  const visible = useMemo(() => filterRoster(clients, tab, query), [clients, tab, query])

  const closeInvite = () => {
    setInviteOpen(false)
    if (tab !== 'active') return
    // Show the new invite where it lives
    if (useTrainerClientsStore.getState().clients.some((c) => c.status === 'pending')) setTab('pending')
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-fg">{t.clients.title}</h1>
          <p className="text-sm text-muted">{t.clients.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => setInviteOpen(true)}
          className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500"
        >
          {t.clients.addClient}
        </button>
      </header>

      <PendingFeedbackList items={pendingReviews} clients={clients} />

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div role="tablist" aria-label={t.clients.statusTabs} className="flex gap-1 overflow-x-auto rounded-xl bg-surface p-1">
          {rosterTabs(language).map((tabItem) => (
            <button
              key={tabItem.id}
              type="button"
              role="tab"
              aria-selected={tab === tabItem.id}
              onClick={() => setTab(tabItem.id)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-sm transition-colors ${
                tab === tabItem.id ? 'bg-raised font-semibold text-fg' : 'text-muted hover:text-fg'
              }`}
            >
              {tabItem.label} <span className="text-xs text-subtle">{counts[tabItem.id]}</span>
            </button>
          ))}
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.clients.search}
          aria-label={t.clients.searchLabel}
          className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-fg placeholder-subtle focus:border-blue-500 focus:outline-none md:w-72"
        />
      </div>

      {error && !hasFetched ? (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {errorOf(error)}
        </div>
      ) : loading && !hasFetched ? (
        <div className="flex justify-center py-12" aria-label={t.clients.loading}>
          <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
        </div>
      ) : visible.length === 0 ? (
        query.trim() ? (
          <EmptyState title={t.clients.noMatches} description={t.clients.noMatchesBody(t.roster.tabs[tab], query.trim())} />
        ) : (
          <EmptyState
            {...t.clients.empty[tab]}
            action={tab === 'active' ? { label: t.clients.inviteClient, onClick: () => setInviteOpen(true) } : undefined}
          />
        )
      ) : (
        <div data-testid="client-grid" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((client) => (
            <ClientCard
              key={client.id}
              client={client}
              stats={client.clientId ? stats[client.clientId] : undefined}
              onCancelInvite={client.status === 'pending' ? archiveLink : undefined}
              paymentBadge={
                paymentsLoaded && client.status === 'active' && client.clientId ? (
                  <ClientStandingBadge
                    standing={standingFor(client.clientId, { settings: paymentSettings, fees, charges, payments, claims }, today)}
                    currency={paymentSettings?.currency ?? DEFAULT_CURRENCY}
                  />
                ) : undefined
              }
            />
          ))}
        </div>
      )}

      <InviteClientModal isOpen={inviteOpen} onClose={closeInvite} />
    </div>
  )
}
