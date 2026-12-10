import { useEffect, useState } from 'react'
import { useTemplateStore } from '../stores/templateStore'
import type { TemplateRef } from './AssignToClientsModal'
import { useErrorText, useT } from '../i18n/useT'

interface AssignTemplateModalProps {
  isOpen: boolean
  clientId: string
  clientName: string
  onClose: () => void
  /** Called after a successful copy, so the page can reload the client's plans */
  onAssigned: () => void
}


/** Client detail: pick one of the trainer's templates and copy it into this client's account. */
export function AssignTemplateModal({ isOpen, ...props }: AssignTemplateModalProps) {
  // Mounted only while open, so every opening starts with no choice and no error
  return isOpen ? <AssignTemplateDialog {...props} /> : null
}

function AssignTemplateDialog({ clientId, clientName, onClose, onAssigned }: Omit<AssignTemplateModalProps, 'isOpen'>) {
  const t = useT()
  const errorOf = useErrorText()
  const plans = useTemplateStore((s) => s.plans)
  const routines = useTemplateStore((s) => s.routines)
  const hasFetched = useTemplateStore((s) => s.hasFetched)
  const loadError = useTemplateStore((s) => s.error)
  const [choice, setChoice] = useState<TemplateRef | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // Always fresh: the trainer may have just edited templates in another tab
    void useTemplateStore.getState().fetchTemplates(true)
  }, [])

  const assign = async () => {
    if (!choice) return
    setBusy(true)
    setError(null)
    try {
      const store = useTemplateStore.getState()
      const run = choice.kind === 'plan' ? store.assignPlan : store.assignRoutine
      const [result] = await run(choice.id, [clientId])
      if (!result || !result.ok) {
        setError(errorOf(result && !result.ok ? result.error : null))
        return
      }
      onAssigned()
      onClose()
    } catch (err) {
      setError(errorOf(err))
    } finally {
      setBusy(false)
    }
  }

  const option = (ref: TemplateRef, detail: string) => (
    <li key={`${ref.kind}-${ref.id}`}>
      <label className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 hover:bg-white/5">
        <input
          type="radio"
          name="template"
          checked={choice?.kind === ref.kind && choice.id === ref.id}
          onChange={() => setChoice(ref)}
          className="h-4 w-4 accent-blue-500"
        />
        <span className="min-w-0 flex-1 truncate text-sm text-white">{ref.name}</span>
        <span className="shrink-0 text-xs text-gray-500">{detail}</span>
      </label>
    </li>
  )

  const empty = hasFetched && plans.length === 0 && routines.length === 0

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => !busy && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="assign-template-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md space-y-4 rounded-2xl border border-gray-800 bg-gray-900 p-5"
      >
        <div>
          <h2 id="assign-template-title" className="text-lg font-semibold text-white">
            {t.assignTemplate.title(clientName)}
          </h2>
          <p className="text-sm text-gray-400">{t.assignTemplate.body}</p>
        </div>

        {!hasFetched ? (
          <p className="text-sm text-gray-500">{loadError ? errorOf(loadError) : t.assignTemplate.loading}</p>
        ) : empty ? (
          <p className="text-sm text-gray-500">{t.assignTemplate.none}</p>
        ) : (
          <div className="max-h-72 space-y-3 overflow-y-auto">
            {plans.length > 0 && (
              <section>
                <h3 className="px-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500">{t.assignTemplate.plans}</h3>
                <ul>
                  {plans.map((p) =>
                    option(
                      { kind: 'plan', id: p.id, name: p.name },
                      t.units.routines(routines.filter((r) => r.planId === p.id).length)
                    )
                  )}
                </ul>
              </section>
            )}
            {routines.length > 0 && (
              <section>
                <h3 className="px-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500">{t.assignTemplate.routines}</h3>
                <ul>{routines.map((r) => option({ kind: 'routine', id: r.id, name: r.name }, t.units.exercises(r.exercises.length)))}</ul>
              </section>
            )}
          </div>
        )}

        {error && (
          <p role="alert" className="text-sm text-red-400">
            {error}
          </p>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy || !choice}
            onClick={() => void assign()}
            className="flex-1 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-40"
          >
            {busy ? t.assignTemplate.assigning : t.assignTemplate.assign}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="flex-1 rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20"
          >
            {t.common.cancel}
          </button>
        </div>
      </div>
    </div>
  )
}
