import { Link } from 'react-router-dom'
import { EmptyState } from '../../components/EmptyState'

export function TrainerClientDetailPage() {
  return (
    <div className="space-y-6">
      <Link to="/trainer/clients" className="text-sm text-gray-400 hover:text-white">
        ← Back to clients
      </Link>
      <EmptyState title="Client not available" description="This client's details will appear here." />
    </div>
  )
}
