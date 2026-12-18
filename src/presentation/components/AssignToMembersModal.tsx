import { useMemo, useState } from 'react'
import type { CloneResult } from '@/domain/usecases/CloneTemplateToClients'
import { useOrganizationStore } from '../stores/organizationStore'
import { useGymTemplateStore } from '../stores/gymTemplateStore'
import { useErrorText, useT } from '../i18n/useT'
import type { TemplateRef } from './AssignToClientsModal'

/** A gym's Templates page (P36.5b): copy one gym template to one or more of the gym's current members. */
export function AssignToMembersModal({ orgId, template, onClose }: { orgId: string; template: TemplateRef | null; onClose: () => void }) {
  if (!template) return null
  // Keyed so every opening starts with a clean selection and no old results
  return <AssignToMembersDialog key={`${template.kind}-${template.id}`} orgId={orgId} template={template} onClose={onClose} />
}

function AssignToMembersDialog({ orgId, template, onClose }: { orgId: string; template: TemplateRef; onClose: () => void }) {
  const t = useT()
  const errorOf = useErrorText()
  const management = useOrganizationStore((s) => s.management)
  const [selected, setSelected] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [results, setResults] = useState<CloneResult[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const g = t.gymTemplates

  const members = useMemo(
    () => (management?.orgId === orgId ? management.people.filter((p) => p.role === 'member') : []),
    [management, orgId],
  )
  const nameOf = (id: string) => {
    const m = members.find((p) => p.userId === id)
    return m ? m.fullName?.trim() || m.email : t.gym.roles.member
  }
  const toggle = (id: string) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  const assign = async () => {
    setBusy(true)
    setError(null)
    try {
      const store = useGymTemplateStore.getState()
      const run = template.kind === 'plan' ? store.assignPlan : store.assignRoutine
      setResults(await run(template.id, selected))
    } catch (err) {
      setError(errorOf(err))
    } finally {
      setBusy(false)
    }
  }

  const done = results?.filter((r) => r.ok) ?? []
  const failed = results?.filter((r): r is Extract<CloneResult, { ok: false }> => !r.ok) ?? []

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => !busy && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="assign-members-title" onClick={(e) => e.stopPropagation()} className="w-full max-w-md space-y-4 rounded-2xl border border-line bg-surface p-5">
        <div>
          <h2 id="assign-members-title" className="text-lg font-semibold text-fg">
            {g.assignTitle(template.name)}
          </h2>
          <p className="text-sm text-muted">{template.kind === 'plan' ? g.assignBodyPlan : g.assignBodyRoutine}</p>
        </div>
        {results ? (
          <div className="space-y-2 text-sm">
            {done.length > 0 && (
              <p role="status" className="text-emerald-300">
                {g.assignedTo(done.map((r) => nameOf(r.clientId)).join(', '))}
              </p>
            )}
            {failed.map((r) => (
              <p key={r.clientId} role="alert" className="text-red-400">
                {nameOf(r.clientId)}: {errorOf(r.error)}
              </p>
            ))}
          </div>
        ) : members.length === 0 ? (
          <p className="text-sm text-subtle">{g.noMembers}</p>
        ) : (
          <ul className="max-h-64 space-y-1 overflow-y-auto">
            {members.map((m) => (
              <li key={m.userId}>
                <label className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 hover:bg-tint/5">
                  <input type="checkbox" checked={selected.includes(m.userId)} onChange={() => toggle(m.userId)} className="h-4 w-4 accent-blue-500" />
                  <span className="truncate text-sm text-fg">{m.fullName?.trim() || m.email}</span>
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
            <button type="button" onClick={onClose} className="flex-1 rounded-xl bg-tint/10 px-4 py-2 text-sm font-semibold text-fg hover:bg-tint/20">
              {t.common.done}
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={busy || selected.length === 0}
                onClick={() => void assign()}
                className="flex-1 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-40"
              >
                {busy ? t.assignToClients.assigning : selected.length > 0 ? g.assignTo(selected.length) : t.assignToClients.assign}
              </button>
              <button type="button" disabled={busy} onClick={onClose} className="flex-1 rounded-xl bg-tint/10 px-4 py-2 text-sm font-semibold text-fg hover:bg-tint/20">
                {t.common.cancel}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
