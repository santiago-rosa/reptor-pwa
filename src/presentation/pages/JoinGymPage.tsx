import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { OrganizationInviteLookup, OrgRole } from '@/domain/entities/Organization'
import { useOrganizationStore } from '../stores/organizationStore'
import { useAuthStore } from '../stores/authStore'
import { useProfileStore } from '../stores/profileStore'
import { useErrorText, useT } from '../i18n/useT'
import { errorText } from '../i18n/errors'
import { currentDictionary } from '../i18n/dictionaries'
import { supportWhatsAppUrl } from '../utils/support'
import { APP_VERSION } from '../utils/appVersion'

type View =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; invite: OrganizationInviteLookup | null }
  | { kind: 'joined'; gym: string; role: OrgRole }

/**
 * `/gym/join/:code` (P36.2): a gym's coach or member link. Survives sign-in like a coach's
 * `/join/:code`. Says what joining means before the person agrees.
 */
export function JoinGymPage() {
  const t = useT()
  const errorOf = useErrorText()
  const navigate = useNavigate()
  const { code = '' } = useParams()
  const user = useAuthStore((s) => s.user)
  const [view, setView] = useState<View>({ kind: 'loading' })
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<unknown>(null)
  const j = t.gymJoin

  useEffect(() => {
    let cancelled = false
    useOrganizationStore
      .getState()
      .lookupInvite(code)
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

  if (view.kind === 'loading') {
    return (
      <div className="flex justify-center py-16" aria-label={t.shell.loading}>
        <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
      </div>
    )
  }

  if (view.kind === 'error') {
    return card(
      <>
        <h1 className="text-lg font-bold text-fg">{j.loadFailed}</h1>
        <p className="text-sm text-muted">{view.message}</p>
        {homeLink}
      </>
    )
  }

  if (view.kind === 'joined') {
    return card(
      <>
        <h1 className="text-lg font-bold text-fg">{j.joinedTitle(view.gym)}</h1>
        <p className="text-sm text-muted">{view.role === 'coach' ? j.joinedCoach : j.joinedMember}</p>
        <button
          type="button"
          onClick={() => navigate('/profile', { replace: true })}
          className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500"
        >
          {j.continue}
        </button>
      </>
    )
  }

  const invite = view.invite
  if (!invite || !invite.usable) {
    return card(
      <>
        <h1 className="text-lg font-bold text-fg">{j.invalidTitle}</h1>
        <p className="text-sm text-muted">{j.invalidBody}</p>
        {homeLink}
      </>
    )
  }

  if (invite.myRole) {
    return card(
      <>
        <h1 className="text-lg font-bold text-fg">{j.alreadyIn(invite.orgName)}</h1>
        <p className="text-sm text-muted">{j.alreadyInBody(t.gym.roles[invite.myRole])}</p>
        {homeLink}
      </>
    )
  }

  if (invite.role === 'coach' && invite.coachAccessRevoked) {
    const whatsApp = supportWhatsAppUrl(t.support.prefill(user?.email ?? '', APP_VERSION))
    return card(
      <>
        <h1 className="text-lg font-bold text-fg">{j.revokedTitle}</h1>
        <p className="text-sm text-muted">{j.revokedBody}</p>
        {whatsApp && (
          <a href={whatsApp} target="_blank" rel="noopener noreferrer" className="block w-full rounded-xl bg-green-600 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-green-700">
            {t.support.helpButton}
          </a>
        )}
        {homeLink}
      </>
    )
  }

  const join = async () => {
    setBusy(true)
    setActionError(null)
    try {
      const role = await useOrganizationStore.getState().join(code)
      // A coach link switched Trainer Mode on: reload the profile so it shows up now
      const profileId = useProfileStore.getState().profile?.id ?? user?.id
      if (role === 'coach' && profileId) await useProfileStore.getState().fetchProfile(profileId, true)
      setView({ kind: 'joined', gym: invite.orgName, role })
    } catch (err) {
      setActionError(err)
      setBusy(false)
    }
  }

  return card(
    <>
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-blue-400">{j.eyebrow}</p>
        <h1 className="text-lg font-bold text-fg">{invite.role === 'coach' ? j.asCoach(invite.orgName) : j.asMember(invite.orgName)}</h1>
      </div>
      <p className="text-sm text-muted">{invite.role === 'coach' ? j.coachConsent(invite.orgName) : j.memberConsent(invite.orgName)}</p>
      {actionError !== null && (
        <p role="alert" className="text-xs text-red-400">
          {errorOf(actionError)}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void join()}
          className="flex-1 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
        >
          {j.join}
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
