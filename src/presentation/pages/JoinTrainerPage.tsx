import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { TrainerInviteLookup } from '@/domain/entities/TrainerInvite'
import { useTrainerConnectionsStore } from '../stores/trainerConnectionsStore'
import { TrainerAccessNote } from '../components/TrainerAccessNote'
import { trainerLabel } from '../utils/trainerFormat'

type ViewState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; invite: TrainerInviteLookup | null }
  | { kind: 'accepted'; trainerName: string }

export function JoinTrainerPage() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const [view, setView] = useState<ViewState>({ kind: 'loading' })
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    useTrainerConnectionsStore
      .getState()
      .lookupInvite(code)
      .then((invite) => !cancelled && setView({ kind: 'ready', invite }))
      .catch((err: unknown) => {
        if (!cancelled) {
          setView({ kind: 'error', message: err instanceof Error ? err.message : 'Could not load invite' })
        }
      })
    return () => {
      cancelled = true
    }
  }, [code])

  const card = (children: React.ReactNode) => (
    <div className="space-y-4 rounded-2xl border border-gray-800 bg-gray-900/60 p-5">{children}</div>
  )
  const backLink = (
    <Link to="/routines" className="block text-center text-sm text-gray-400 hover:text-white">
      Go to my routines
    </Link>
  )

  if (view.kind === 'loading') {
    return (
      <div className="flex justify-center py-16" aria-label="Loading">
        <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
      </div>
    )
  }

  if (view.kind === 'error') {
    return card(
      <>
        <h1 className="text-lg font-bold text-white">Couldn't load this invite</h1>
        <p className="text-sm text-gray-400">{view.message}</p>
        {backLink}
      </>
    )
  }

  if (view.kind === 'accepted') {
    return card(
      <>
        <h1 className="text-lg font-bold text-white">You're connected</h1>
        <p className="text-sm text-gray-400">{view.trainerName} is now one of your trainers.</p>
        <button
          type="button"
          onClick={() => navigate('/routines', { replace: true })}
          className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500"
        >
          Continue
        </button>
      </>
    )
  }

  const invite = view.invite
  if (!invite) {
    return card(
      <>
        <h1 className="text-lg font-bold text-white">Invite not found</h1>
        <p className="text-sm text-gray-400">This invite link is invalid, was already used, or was cancelled.</p>
        {backLink}
      </>
    )
  }

  const name = trainerLabel(invite.trainerName, invite.trainerEmail)

  if (invite.isOwnInvite) {
    return card(
      <>
        <h1 className="text-lg font-bold text-white">This is your own invite</h1>
        <p className="text-sm text-gray-400">Share this link with the athlete you want to coach.</p>
        {backLink}
      </>
    )
  }

  if (invite.status === 'active') {
    return card(
      <>
        <h1 className="text-lg font-bold text-white">Already connected</h1>
        <p className="text-sm text-gray-400">{name} is already one of your trainers.</p>
        {backLink}
      </>
    )
  }

  if (invite.requiresEmail && !invite.emailMatches) {
    return card(
      <>
        <h1 className="text-lg font-bold text-white">This invite is for someone else</h1>
        <p className="text-sm text-gray-400">
          {name} sent this invite to a different email address. Sign in with that account to accept it.
        </p>
        {backLink}
      </>
    )
  }

  const accept = async () => {
    setBusy(true)
    setActionError(null)
    try {
      await useTrainerConnectionsStore.getState().acceptInviteCode(code)
      setView({ kind: 'accepted', trainerName: name })
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not accept invite')
    } finally {
      setBusy(false)
    }
  }

  const decline = async () => {
    setBusy(true)
    setActionError(null)
    try {
      // Email invites are formally declined; link invites are simply left unused
      if (invite.requiresEmail) await useTrainerConnectionsStore.getState().declineInvite(invite.id)
      navigate('/routines', { replace: true })
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not decline invite')
      setBusy(false)
    }
  }

  return card(
    <>
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-blue-400">Trainer invite</p>
        <h1 className="text-lg font-bold text-white">{name} wants to coach you</h1>
      </div>
      <TrainerAccessNote trainerName={name} />
      {actionError && (
        <p role="alert" className="text-xs text-red-400">
          {actionError}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void accept()}
          className="flex-1 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
        >
          Accept
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void decline()}
          className="flex-1 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20 disabled:opacity-50"
        >
          Decline
        </button>
      </div>
    </>
  )
}
