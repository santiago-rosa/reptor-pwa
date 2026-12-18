import { useState } from 'react'
import { Link } from 'react-router-dom'
import { gymMemberPath } from '../utils/gymLinks'
import type { OrganizationPerson } from '@/domain/entities/Organization'
import { useOrganizationStore } from '../stores/organizationStore'
import { formatDate } from '../i18n/format'
import { useErrorText, useLanguage, useT } from '../i18n/useT'

const secondary = 'rounded-lg border border-line-strong px-3 py-1.5 text-xs font-semibold text-secondary hover:bg-raised disabled:opacity-50'
const danger = 'rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50'

/** Someone in a gym (P36.2, P36.3); a member's name opens their page (P36.4b); the owner removes people after confirming */
export function GymPersonRow({ orgId, person, canRemove }: { orgId: string; person: OrganizationPerson; canRemove: boolean }) {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const removePerson = useOrganizationStore((s) => s.removePerson)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const name = person.fullName?.trim() || person.email
  const m = t.gymManage

  const remove = async () => {
    setError(null)
    setBusy(true)
    try {
      await removePerson(orgId, person.userId)
    } catch (err) {
      setError(err)
      setBusy(false)
    }
  }

  return (
    <li data-testid="gym-person" className="space-y-2 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          {person.role === 'member' ? (
            <Link to={gymMemberPath(orgId, person.userId)} className="block truncate text-sm font-medium text-fg hover:text-blue-300 hover:underline">
              {name}
            </Link>
          ) : (
            <p className="truncate text-sm font-medium text-fg">{name}</p>
          )}
          <p className="truncate text-xs text-muted">
            {person.fullName?.trim() ? `${person.email} · ` : ''}
            {m.joined(formatDate(person.joinedAt, language))}
          </p>
        </div>
        {canRemove && person.role !== 'owner' && !confirming && (
          <button type="button" onClick={() => setConfirming(true)} className={secondary}>
            {m.remove}
          </button>
        )}
      </div>
      {confirming && (
        <div className="space-y-2 rounded-lg border border-red-500/30 bg-red-500/5 p-2">
          <p className="text-xs text-secondary">{m.removeConfirm(name)}</p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfirming(false)} disabled={busy} className={secondary}>
              {t.common.cancel}
            </button>
            <button type="button" onClick={() => void remove()} disabled={busy} className={danger}>
              {m.confirmRemove}
            </button>
          </div>
        </div>
      )}
      {error !== null && (
        <p role="alert" className="text-xs text-red-400">
          {errorOf(error)}
        </p>
      )}
    </li>
  )
}
