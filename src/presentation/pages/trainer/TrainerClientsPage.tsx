import { useState } from 'react'
import { EmptyState } from '../../components/EmptyState'
import { InviteClientModal } from '../../components/InviteClientModal'

export function TrainerClientsPage() {
  const [inviteOpen, setInviteOpen] = useState(false)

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
      <EmptyState
        title="No clients yet"
        description="Invite an athlete — once they accept, they'll appear here."
        action={{ label: 'Invite a client', onClick: () => setInviteOpen(true) }}
      />
      <InviteClientModal isOpen={inviteOpen} onClose={() => setInviteOpen(false)} />
    </div>
  )
}
