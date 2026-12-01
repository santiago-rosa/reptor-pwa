import { EmptyState } from '../../components/EmptyState'

export function TrainerTemplatesPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-white">Templates</h1>
        <p className="text-sm text-gray-400">Reusable plans and routines to assign to clients</p>
      </header>
      <EmptyState
        title="No templates yet"
        description="Plans and routines you save as templates will appear here."
      />
    </div>
  )
}
