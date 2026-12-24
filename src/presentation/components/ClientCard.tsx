import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { TrainerClient } from '@/domain/entities/TrainerClient'
import type { ClientActivityStats } from '@/domain/entities/ClientActivityStats'
import { clientDisplayName, formatLastWorkout, formatVolume, formatWorkoutCount } from '../utils/clientRoster'
import { inviteLinkFor } from '../utils/trainerFormat'
import { useErrorText, useLanguage, useT } from '../i18n/useT'
import { formatDate } from '../i18n/format'

interface ClientCardProps {
  client: TrainerClient
  stats?: ClientActivityStats
  onCancelInvite?: (linkId: string) => Promise<void>
  /** The client's payment standing (P42.2), shown next to the name */
  paymentBadge?: ReactNode
}

const Avatar = ({ label }: { label: string }) => (
  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-600/20 text-sm font-bold text-blue-300">
    {label.charAt(0).toUpperCase()}
  </div>
)

export function ClientCard({ client, stats, onCancelInvite, paymentBadge }: ClientCardProps) {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const name = clientDisplayName(client, language)
  const [copied, setCopied] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (client.status === 'active' && client.clientId) {
    return (
      <Link
        to={`/trainer/clients/${client.clientId}`}
        data-testid="client-card"
        className="block rounded-2xl border border-line bg-surface/60 p-4 transition-colors hover:border-line-strong hover:bg-surface"
      >
        <div className="flex items-center gap-3">
          <Avatar label={name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-fg">{name}</p>
            {client.clientName && client.clientEmail && (
              <p className="truncate text-xs text-muted">{client.clientEmail}</p>
            )}
          </div>
          {paymentBadge && <div className="shrink-0">{paymentBadge}</div>}
        </div>
        {/* Same labels and rules as the client page's Overview (P19.3) */}
        <dl className="mt-4 grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl bg-canvas/60 px-2 py-2">
            <dt className="text-[10px] uppercase tracking-wider text-subtle">{t.clientCard.lastWorkout}</dt>
            <dd className="mt-0.5 truncate text-xs font-semibold text-fg">{formatLastWorkout(stats?.lastWorkoutAt, undefined, language)}</dd>
          </div>
          <div className="rounded-xl bg-canvas/60 px-2 py-2">
            <dt className="text-[10px] uppercase tracking-wider text-subtle">{t.clientCard.last7}</dt>
            <dd className="mt-0.5 text-xs font-semibold text-fg">{formatWorkoutCount(stats?.workoutsLast7Days ?? 0, language)}</dd>
          </div>
          <div className="rounded-xl bg-canvas/60 px-2 py-2">
            <dt className="text-[10px] uppercase tracking-wider text-subtle">{t.clientCard.volume7}</dt>
            <dd className="mt-0.5 truncate text-xs font-semibold text-fg">{formatVolume(stats?.volumeLast7Days ?? 0, language)}</dd>
          </div>
          <div className="rounded-xl bg-canvas/60 px-2 py-2">
            <dt className="text-[10px] uppercase tracking-wider text-subtle">{t.clientCard.plans}</dt>
            <dd className="mt-0.5 text-xs font-semibold text-fg">{stats?.plansCount ?? 0}</dd>
          </div>
        </dl>
      </Link>
    )
  }

  if (client.status === 'pending') {
    const link = inviteLinkFor(client.inviteCode)
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(link)
        setCopied(true)
      } catch {
        setCopied(false)
      }
    }
    const cancel = async () => {
      if (!onCancelInvite) return
      setBusy(true)
      setError(null)
      try {
        await onCancelInvite(client.id)
      } catch (err) {
        setError(errorOf(err))
        setBusy(false)
      }
    }
    return (
      <div data-testid="client-card" className="rounded-2xl border border-dashed border-line-strong bg-surface/40 p-4 space-y-3">
        <div className="flex items-center gap-3">
          <Avatar label={name} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-fg">{name}</p>
            <p className="text-xs text-warning/90">
              {client.inviteEmail ? t.clientCard.invitePending : t.clientCard.linkUnused}
            </p>
          </div>
        </div>
        {confirming ? (
          <div className="space-y-2">
            <p className="text-xs text-muted">{t.clientCard.cancelConfirm}</p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void cancel()}
                className="flex-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50"
              >
                {t.clientCard.cancelInvite}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="flex-1 rounded-lg bg-tint/10 px-3 py-1.5 text-xs font-semibold text-fg hover:bg-tint/20"
              >
                {t.clientCard.keep}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void copy()}
              className="flex-1 rounded-lg bg-tint/10 px-3 py-1.5 text-xs font-semibold text-fg hover:bg-tint/20"
            >
              {copied ? t.clientCard.copied : t.clientCard.copyLink}
            </button>
            {onCancelInvite && (
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className="flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-muted hover:bg-red-500/10 hover:text-red-300"
              >
                {t.common.cancel}
              </button>
            )}
          </div>
        )}
        {error && (
          <p role="alert" className="text-xs text-red-400">
            {error}
          </p>
        )}
      </div>
    )
  }

  // Archived: unlinked client, or a declined/cancelled invite
  const archivedBody = (
    <div className="flex items-center gap-3">
      <Avatar label={name} />
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-tertiary">{name}</p>
        <p className="text-xs text-subtle">
          {client.clientId
            ? `${t.clientCard.noLongerConnected}${client.endedAt ? t.clientCard.since(formatDate(client.endedAt, language)) : ''}`
            : t.clientCard.inviteClosed}
        </p>
      </div>
    </div>
  )
  // An unlinked client opens a read-only record (history up to the unlink date, your own plans)
  if (client.clientId) {
    return (
      <Link
        to={`/trainer/clients/${client.clientId}`}
        data-testid="client-card"
        className="block rounded-2xl border border-line/60 bg-surface/30 p-4 opacity-80 transition hover:border-line-strong hover:opacity-100"
      >
        {archivedBody}
      </Link>
    )
  }
  return (
    <div data-testid="client-card" className="rounded-2xl border border-line/60 bg-surface/30 p-4 opacity-80">
      {archivedBody}
    </div>
  )
}
