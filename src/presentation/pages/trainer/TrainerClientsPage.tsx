import { EmptyState } from '../../components/EmptyState'

export function TrainerClientsPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-white">Clients</h1>
        <p className="text-sm text-gray-400">Manage your athletes' plans, routines and progress</p>
      </header>
      <EmptyState
        title="No clients yet"
        description="Athletes who accept your invite will appear here."
      />
    </div>
  )
}
