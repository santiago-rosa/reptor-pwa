import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { CoachInviteLookup } from '@/domain/entities/CoachInvite'
import { useAuthStore } from '../stores/authStore'
import { useProfileStore } from '../stores/profileStore'
import { useErrorText, useT } from '../i18n/useT'
import { errorText } from '../i18n/errors'
import { currentDictionary } from '../i18n/dictionaries'
import { supportWhatsAppUrl } from '../utils/support'
import { APP_VERSION } from '../utils/appVersion'
import { TRAINER_HOME } from '../utils/coachInviteLinks'

type View =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; invite: CoachInviteLookup | null }
  | { kind: 'done' }

/**
 * `/coach/join/:code` (P35.2): a coach invite link from the admin. Survives sign-in like the other
 * join links. Says which account gets Trainer Mode before the person agrees.
 */
export function JoinCoachPage() {
  const t = useT()
  const errorOf = useErrorText()
  const navigate = useNavigate()
  const { code = '' } = useParams()
  const email = useAuthStore((s) => s.user?.email ?? '')
  const [view, setView] = useState<View>({ kind: 'loading' })
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<unknown>(null)
  const j = t.coachJoin

  useEffect(() => {
    let cancelled = false
    useProfileStore
      .getState()
      .lookupCoachInvite(code)
      .then((invite) => !cancelled && setView({ kind: 'ready', invite }))
      .catch((err: unknown) => {
        // The dictionary in use now, so the lookup doesn't re-run when it changes
        if (!cancelled) setView({ kind: 'error', message: errorText(err, currentDictionary()) })
      })
    return () => {
      cancelled = true
    }
  }, [code])

  const card = (children: ReactNode) => <div className="space-y-4 rounded-2xl border border-line bg-surface/60 p-5">{children}</div>
  const homeLink = (
    <Link to="/routines" className="block text-center text-sm text-muted hover:text-fg">
      {j.goHome}
    </Link>
  )
  const toTrainer = (
    <button
      type="button"
      onClick={() => navigate(TRAINER_HOME, { replace: true })}
      className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500"
    >
      {j.goToTrainer}
    </button>
  )
  const message = (title: string, body: string, action: ReactNode = homeLink) =>
    card(
      <>
        <h1 className="text-lg font-bold text-fg">{title}</h1>
        <p className="text-sm text-muted">{body}</p>
        {action}
      </>
    )

  if (view.kind === 'loading') {
    return (
      <div className="flex justify-center py-16" aria-label={t.shell.loading}>
        <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
      </div>
    )
  }
  if (view.kind === 'error') return message(j.loadFailed, view.message)
  if (view.kind === 'done') return message(j.doneTitle, j.doneBody, toTrainer)

  const invite = view.invite
  if (!invite) return message(j.invalidTitle, j.invalidBody)
  // Used by this person (opened again, or on another device): it worked, so say so
  if (invite.status === 'used' && invite.usedByMe) return message(j.doneTitle, j.doneBody, toTrainer)
  if (invite.alreadyCoach) return message(j.alreadyTitle, j.alreadyBody, toTrainer)
  if (invite.status === 'used') return message(j.usedTitle, j.usedBody)
  if (invite.status === 'expired') return message(j.expiredTitle, j.expiredBody)
  if (invite.status === 'revoked') return message(j.revokedTitle, j.revokedBody)

  if (invite.coachAccessRevoked) {
    const whatsApp = supportWhatsAppUrl(t.support.prefill(email, APP_VERSION))
    return message(
      j.accessOffTitle,
      j.accessOffBody,
      <>
        {whatsApp && (
          <a href={whatsApp} target="_blank" rel="noopener noreferrer" className="block w-full rounded-xl bg-green-600 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-green-700">
            {t.support.helpButton}
          </a>
        )}
        {homeLink}
      </>
    )
  }

  const accept = async () => {
    setBusy(true)
    setActionError(null)
    try {
      await useProfileStore.getState().acceptCoachInvite(code)
      setView({ kind: 'done' })
    } catch (err) {
      setActionError(err)
      setBusy(false)
    }
  }

  return card(
    <>
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-blue-400">{j.eyebrow}</p>
        <h1 className="text-lg font-bold text-fg">{j.title}</h1>
      </div>
      <p className="text-sm text-muted">{j.body}</p>
      {email && <p className="text-sm text-secondary">{j.forAccount(email)}</p>}
      {actionError !== null && (
        <p role="alert" className="text-xs text-red-400">
          {errorOf(actionError)}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void accept()}
          className="flex-1 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
        >
          {busy ? j.accepting : j.accept}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => navigate('/routines', { replace: true })}
          className="flex-1 rounded-xl bg-tint/10 px-4 py-2.5 text-sm font-semibold text-fg hover:bg-tint/20 disabled:opacity-50"
        >
          {j.notNow}
        </button>
      </div>
    </>
  )
}
