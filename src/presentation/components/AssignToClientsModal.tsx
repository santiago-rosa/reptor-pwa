import { useEffect, useMemo, useState } from 'react'
import type { CloneResult } from '@/domain/usecases/CloneTemplateToClients'
import { useTrainerClientsStore } from '../stores/trainerClientsStore'
import { useTemplateStore } from '../stores/templateStore'
import { clientDisplayName } from '../utils/clientRoster'

export interface TemplateRef {
  kind: 'plan' | 'routine'
  id: string
  name: string
}

interface AssignToClientsModalProps {
  template: TemplateRef | null
  onClose: () => void
}

/** Templates page: copy one template to one or more active clients. */
export function AssignToClientsModal({ template, onClose }: AssignToClientsModalProps) {
  if (!template) return null
  // Keyed so every opening starts with a clean selection and no old results
  return <AssignToClientsDialog key={`${template.kind}-${template.id}`} template={template} onClose={onClose} />
}

function AssignToClientsDialog({ template, onClose }: { template: TemplateRef; onClose: () => void }) {
  const clients = useTrainerClientsStore((s) => s.clients)
  const rosterLoading = useTrainerClientsStore((s) => s.loading)
  const [selected, setSelected] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [results, setResults] = useState<CloneResult[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const active = useMemo(() => clients.filter((c) => c.status === 'active' && c.clientId), [clients])
  const nameOf = (clientId: string) => {
    const link = active.find((c) => c.clientId === clientId)
    return link ? clientDisplayName(link) : 'Client'
  }

  useEffect(() => {
    void useTrainerClientsStore.getState().fetchClients()
  }, [])

  const toggle = (clientId: string) =>
    setSelected((prev) => (prev.includes(clientId) ? prev.filter((id) => id !== clientId) : [...prev, clientId]))

  const assign = async () => {
    setBusy(true)
    setError(null)
    try {
      const store = useTemplateStore.getState()
      const run = template.kind === 'plan' ? store.assignPlan : store.assignRoutine
      setResults(await run(template.id, selected))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not assign')
    } finally {
      setBusy(false)
    }
  }

  const done = results?.filter((r) => r.ok) ?? []
  const failed = results?.filter((r): r is Extract<CloneResult, { ok: false }> => !r.ok) ?? []

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => !busy && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="assign-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md space-y-4 rounded-2xl border border-gray-800 bg-gray-900 p-5"
      >
        <div>
          <h2 id="assign-title" className="text-lg font-semibold text-white">
            Assign &quot;{template.name}&quot;
          </h2>
          <p className="text-sm text-gray-400">
            Each client gets their own copy{template.kind === 'plan' ? ', with all its routines' : ''}. You can tweak a
            client&apos;s copy without touching the template.
          </p>
        </div>

        {results ? (
          <div className="space-y-2 text-sm">
            {done.length > 0 && (
              <p role="status" className="text-emerald-300">
                Assigned to {done.map((r) => nameOf(r.clientId)).join(', ')}.
              </p>
            )}
            {failed.map((r) => (
              <p key={r.clientId} role="alert" className="text-red-400">
                {nameOf(r.clientId)}: {r.error}
              </p>
            ))}
          </div>
        ) : active.length === 0 ? (
          <p className="text-sm text-gray-500">{rosterLoading ? 'Loading clients…' : 'You have no active clients yet.'}</p>
        ) : (
          <ul className="max-h-64 space-y-1 overflow-y-auto">
            {active.map((c) => (
              <li key={c.id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 hover:bg-white/5">
                  <input
                    type="checkbox"
                    checked={selected.includes(c.clientId!)}
                    onChange={() => toggle(c.clientId!)}
                    className="h-4 w-4 accent-blue-500"
                  />
                  <span className="truncate text-sm text-white">{clientDisplayName(c)}</span>
                </label>
              </li>
            ))}
          </ul>
        )}

        {error && (
          <p role="alert" className="text-sm text-red-400">
            {error}
          </p>
        )}

        <div className="flex gap-2">
          {results ? (
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20"
            >
              Done
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={busy || selected.length === 0}
                onClick={() => void assign()}
                className="flex-1 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-40"
              >
                {busy ? 'Assigning…' : `Assign${selected.length > 0 ? ` to ${selected.length}` : ''}`}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                className="flex-1 rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20"
              >
                Cancel
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
