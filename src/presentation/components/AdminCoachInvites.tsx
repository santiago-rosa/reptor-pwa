import { useState, type FormEvent } from 'react'
import { COACH_INVITE_LABEL_MAX, type CoachInvite } from '@/domain/entities/CoachInvite'
import { useAdminStore } from '../stores/adminStore'
import { formatDate } from '../i18n/format'
import { useErrorText, useLanguage, useT } from '../i18n/useT'
import { coachJoinUrl } from '../utils/coachInviteLinks'

const secondary = 'rounded-lg border border-line-strong px-3 py-1.5 text-xs font-semibold text-secondary hover:bg-raised disabled:opacity-50'
const primary = 'rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50'

const STATUS_TONE: Record<CoachInvite['status'], string> = {
  open: 'bg-blue-500/15 text-blue-400',
  used: 'bg-green-500/15 text-green-400',
  expired: 'bg-raised text-muted',
  revoked: 'bg-raised text-muted',
}

function InviteRow({ invite }: { invite: CoachInvite }) {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const revoke = useAdminStore((s) => s.revokeCoachInvite)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [copied, setCopied] = useState(false)
  const m = t.coachInvites
  const url = coachJoinUrl(invite.code)
  const open = invite.status === 'open'

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard blocked: the link is on screen to copy by hand
    }
  }

  const turnOff = async () => {
    setError(null)
    setBusy(true)
    try {
      await revoke(invite.id)
    } catch (err) {
      setError(err)
      setBusy(false)
    }
  }

  const closedOn = invite.closedAt ? formatDate(invite.closedAt, language) : ''
  const detail =
    invite.status === 'used'
      ? m.usedBy(invite.usedBy?.fullName || invite.usedBy?.email || '—', closedOn)
      : invite.status === 'revoked'
        ? m.revokedOn(closedOn)
        : invite.status === 'expired'
          ? m.expiredOn(closedOn)
          : m.expires(formatDate(invite.expiresAt, language))

  return (
    <li data-testid={`coach-invite-${invite.id}`} className="space-y-2 px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`truncate text-sm font-semibold ${invite.label ? 'text-fg' : 'text-muted'}`}>{invite.label || m.noLabel}</p>
          <p className="text-xs text-muted">{detail}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_TONE[invite.status]}`}>{m.status[invite.status]}</span>
      </div>
      {open && (
        <>
          <p className="break-all rounded-lg bg-canvas px-2 py-1.5 font-mono text-xs text-secondary">{url}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void copy()} className={primary}>
              {copied ? m.copied : m.copy}
            </button>
            <button type="button" onClick={() => void turnOff()} disabled={busy} className={secondary}>
              {m.revoke}
            </button>
          </div>
        </>
      )}
      {error !== null && (
        <p role="alert" className="text-xs text-red-400">
          {errorOf(error)}
        </p>
      )}
    </li>
  )
}

/** Coach invite links on the admin overview (P35.2): create one per recruited coach, copy, turn off. */
export function AdminCoachInvites({ invites, loadError }: { invites: CoachInvite[] | null; loadError: string | null }) {
  const t = useT()
  const errorOf = useErrorText()
  const create = useAdminStore((s) => s.createCoachInvite)
  const [label, setLabel] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const m = t.coachInvites

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const invite = await create(label)
      setLabel('')
      // Ready to paste in the DM straight away; the row's button copies it again
      await navigator.clipboard?.writeText(coachJoinUrl(invite.code)).catch(() => undefined)
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="coach-invites" className="rounded-2xl border border-line bg-surface">
      <header className="border-b border-line px-4 py-3">
        <h2 id="coach-invites" className="text-base font-semibold text-fg">
          {m.title}
        </h2>
        <p className="text-xs text-muted">{m.subtitle}</p>
      </header>
      <form onSubmit={(e) => void submit(e)} className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
        <label className="min-w-0 flex-1 text-xs text-muted">
          {m.labelField}
          <input
            type="text"
            value={label}
            maxLength={COACH_INVITE_LABEL_MAX}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={m.labelPlaceholder}
            className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-fg placeholder-subtle focus:border-blue-500 focus:outline-none"
          />
        </label>
        <button type="submit" disabled={busy} className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50">
          {busy ? m.creating : m.create}
        </button>
        {error !== null && (
          <p role="alert" className="w-full text-xs text-red-400">
            {errorOf(error)}
          </p>
        )}
      </form>
      {loadError ? (
        <p role="alert" className="px-4 py-3 text-xs text-red-400">
          {m.loadFailed}
        </p>
      ) : invites && invites.length === 0 ? (
        <p className="px-4 py-3 text-xs text-muted">{m.none}</p>
      ) : (
        <ul className="divide-y divide-line">
          {(invites ?? []).map((invite) => (
            <InviteRow key={invite.id} invite={invite} />
          ))}
        </ul>
      )}
    </section>
  )
}
