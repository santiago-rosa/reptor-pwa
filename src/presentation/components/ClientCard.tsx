import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { TrainerClient } from '@/domain/entities/TrainerClient'
import type { ClientActivityStats } from '@/domain/entities/ClientActivityStats'
import { clientDisplayName, formatLastWorkout, formatVolume, formatWorkoutCount } from '../utils/clientRoster'
import { inviteLinkFor } from '../utils/trainerFormat'

interface ClientCardProps {
  client: TrainerClient
  stats?: ClientActivityStats
  onCancelInvite?: (linkId: string) => Promise<void>
}

const Avatar = ({ label }: { label: string }) => (
  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-600/20 text-sm font-bold text-blue-300">
    {label.charAt(0).toUpperCase()}
  </div>
)

export function ClientCard({ client, stats, onCancelInvite }: ClientCardProps) {
  const name = clientDisplayName(client)
  const [copied, setCopied] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (client.status === 'active' && client.clientId) {
    return (
      <Link
        to={`/trainer/clients/${client.clientId}`}
        data-testid="client-card"
        className="block rounded-2xl border border-gray-800 bg-gray-900/60 p-4 transition-colors hover:border-gray-700 hover:bg-gray-900"
      >
        <div className="flex items-center gap-3">
          <Avatar label={name} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{name}</p>
            {client.clientName && client.clientEmail && (
              <p className="truncate text-xs text-gray-400">{client.clientEmail}</p>
            )}
          </div>
        </div>
        {/* Same labels and rules as the client page's Overview (P19.3) */}
        <dl className="mt-4 grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl bg-gray-950/60 px-2 py-2">
            <dt className="text-[10px] uppercase tracking-wider text-gray-500">Last workout</dt>
            <dd className="mt-0.5 truncate text-xs font-semibold text-white">{formatLastWorkout(stats?.lastWorkoutAt)}</dd>
          </div>
          <div className="rounded-xl bg-gray-950/60 px-2 py-2">
            <dt className="text-[10px] uppercase tracking-wider text-gray-500">Last 7 days</dt>
            <dd className="mt-0.5 text-xs font-semibold text-white">{formatWorkoutCount(stats?.workoutsLast7Days ?? 0)}</dd>
          </div>
          <div className="rounded-xl bg-gray-950/60 px-2 py-2">
            <dt className="text-[10px] uppercase tracking-wider text-gray-500">Volume, 7 days</dt>
            <dd className="mt-0.5 truncate text-xs font-semibold text-white">{formatVolume(stats?.volumeLast7Days ?? 0)}</dd>
          </div>
          <div className="rounded-xl bg-gray-950/60 px-2 py-2">
            <dt className="text-[10px] uppercase tracking-wider text-gray-500">Plans</dt>
            <dd className="mt-0.5 text-xs font-semibold text-white">{stats?.plansCount ?? 0}</dd>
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
        setError(err instanceof Error ? err.message : 'Could not cancel invite')
        setBusy(false)
      }
    }
    return (
      <div data-testid="client-card" className="rounded-2xl border border-dashed border-gray-700 bg-gray-900/40 p-4 space-y-3">
        <div className="flex items-center gap-3">
          <Avatar label={name} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{name}</p>
            <p className="text-xs text-amber-300/90">
              {client.inviteEmail ? 'Invite pending' : 'Shareable link · not used yet'}
            </p>
          </div>
        </div>
        {confirming ? (
          <div className="space-y-2">
            <p className="text-xs text-gray-400">Cancel this invite? The link will stop working.</p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void cancel()}
                className="flex-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50"
              >
                Cancel invite
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="flex-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
              >
                Keep
              </button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void copy()}
              className="flex-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              {copied ? 'Copied' : 'Copy link'}
            </button>
            {onCancelInvite && (
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className="flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-gray-400 hover:bg-red-500/10 hover:text-red-300"
              >
                Cancel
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
        <p className="truncate text-sm font-semibold text-gray-300">{name}</p>
        <p className="text-xs text-gray-500">
          {client.clientId
            ? `No longer connected${client.endedAt ? ` · since ${new Date(client.endedAt).toLocaleDateString()}` : ''}`
            : 'Invite closed'}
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
        className="block rounded-2xl border border-gray-800/60 bg-gray-900/30 p-4 opacity-80 transition hover:border-gray-700 hover:opacity-100"
      >
        {archivedBody}
      </Link>
    )
  }
  return (
    <div data-testid="client-card" className="rounded-2xl border border-gray-800/60 bg-gray-900/30 p-4 opacity-80">
      {archivedBody}
    </div>
  )
}
