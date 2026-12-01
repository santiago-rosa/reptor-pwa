import { useEffect, useMemo, useState } from 'react'
import { EmptyState } from '../../components/EmptyState'
import { InviteClientModal } from '../../components/InviteClientModal'
import { ClientCard } from '../../components/ClientCard'
import { useTrainerClientsStore } from '../../stores/trainerClientsStore'
import { ROSTER_TABS, countByStatus, filterRoster, type RosterTab } from '../../utils/clientRoster'

const EMPTY_COPY: Record<RosterTab, { title: string; description: string }> = {
  active: { title: 'No clients yet', description: "Invite an athlete — once they accept, they'll appear here." },
  pending: { title: 'No pending invites', description: 'Invites you send appear here until they are accepted.' },
  archived: { title: 'Nothing archived', description: 'Unlinked clients and closed invites appear here.' },
}

export function TrainerClientsPage() {
  const clients = useTrainerClientsStore((s) => s.clients)
  const stats = useTrainerClientsStore((s) => s.stats)
  const loading = useTrainerClientsStore((s) => s.loading)
  const error = useTrainerClientsStore((s) => s.error)
  const hasFetched = useTrainerClientsStore((s) => s.hasFetched)
  const archiveLink = useTrainerClientsStore((s) => s.archiveLink)

  const [tab, setTab] = useState<RosterTab>('active')
  const [query, setQuery] = useState('')
  const [inviteOpen, setInviteOpen] = useState(false)

  // Always refresh on visit so newly accepted invites show up
  useEffect(() => {
    void useTrainerClientsStore.getState().fetchClients(true)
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
          <h1 className="text-2xl font-bold tracking-tight text-white">Clients</h1>
          <p className="text-sm text-gray-400">Manage your athletes' plans, routines and progress</p>
        </div>
        <button
          type="button"
          onClick={() => setInviteOpen(true)}
          className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500"
        >
          + Add Client
        </button>
      </header>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div role="tablist" aria-label="Client status" className="flex gap-1 overflow-x-auto rounded-xl bg-gray-900 p-1">
          {ROSTER_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-sm transition-colors ${
                tab === t.id ? 'bg-gray-800 font-semibold text-white' : 'text-gray-400 hover:text-white'
              }`}
            >
              {t.label} <span className="text-xs text-gray-500">{counts[t.id]}</span>
            </button>
          ))}
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name or email"
          aria-label="Search clients"
          className="w-full rounded-xl border border-gray-800 bg-gray-900 px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none md:w-72"
        />
      </div>

      {error && !hasFetched ? (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      ) : loading && !hasFetched ? (
        <div className="flex justify-center py-12" aria-label="Loading clients">
          <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
        </div>
      ) : visible.length === 0 ? (
        query.trim() ? (
          <EmptyState title="No matches" description={`No ${ROSTER_TABS.find((t) => t.id === tab)!.label.toLowerCase()} match "${query.trim()}".`} />
        ) : (
          <EmptyState
            {...EMPTY_COPY[tab]}
            action={tab === 'active' ? { label: 'Invite a client', onClick: () => setInviteOpen(true) } : undefined}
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
            />
          ))}
        </div>
      )}

      <InviteClientModal isOpen={inviteOpen} onClose={closeInvite} />
    </div>
  )
}
