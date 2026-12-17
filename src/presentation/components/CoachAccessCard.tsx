import { useEffect, useState } from 'react'
import { useProfileStore } from '../stores/profileStore'
import { useErrorText, useT } from '../i18n/useT'
import { supportWhatsAppUrl } from '../utils/support'
import { APP_VERSION } from '../utils/appVersion'

/**
 * Coach access for an athlete (P35.1), in the Profile page's Coaching section. Trainer Mode is
 * granted by the admin: the athlete asks here, then sees the request pending (with a WhatsApp
 * nudge) or declined (ask again). Once approved, the store reloads the profile and the page
 * shows "Switch to Trainer Mode" instead of this card.
 */
export function CoachAccessCard({ email }: { email: string }) {
  const t = useT()
  const errorOf = useErrorText()
  const profile = useProfileStore((s) => s.profile)
  const coachAccess = useProfileStore((s) => s.coachAccess)
  const requestCoachAccess = useProfileStore((s) => s.requestCoachAccess)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const profileId = profile?.id

  // Asked every time the page opens, so an approval shows up without signing out
  useEffect(() => {
    if (profileId) void useProfileStore.getState().fetchCoachAccess()
  }, [profileId])

  const ask = async () => {
    setError(null)
    setSending(true)
    try {
      await requestCoachAccess()
    } catch (err) {
      setError(err)
    } finally {
      setSending(false)
    }
  }

  const whatsAppUrl = supportWhatsAppUrl(t.coachAccess.prefill(email, APP_VERSION))
  const whatsApp = whatsAppUrl && (
    <a
      href={whatsAppUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="block w-full rounded-xl bg-green-600 px-4 py-2.5 text-center text-sm font-semibold text-white transition-colors hover:bg-green-700"
    >
      {t.coachAccess.tellUs}
    </a>
  )
  const errorLine = error !== null && (
    <p role="alert" className="text-xs text-red-400">
      {errorOf(error)}
    </p>
  )

  if (coachAccess === 'pending' || coachAccess === 'approved') {
    return (
      <>
        <div>
          <p className="text-sm font-semibold text-fg">{t.coachAccess.pendingTitle}</p>
          <p className="text-xs text-muted">{t.coachAccess.pendingBody}</p>
        </div>
        {whatsApp}
      </>
    )
  }

  if (coachAccess === 'revoked') {
    return (
      <>
        <div>
          <p className="text-sm font-semibold text-fg">{t.coachAccess.revokedTitle}</p>
          <p className="text-xs text-muted">{t.coachAccess.revokedBody}</p>
        </div>
        {whatsApp}
      </>
    )
  }

  if (coachAccess === 'declined') {
    return (
      <>
        <div>
          <p className="text-sm font-semibold text-fg">{t.coachAccess.declinedTitle}</p>
          <p className="text-xs text-muted">{t.coachAccess.declinedBody}</p>
        </div>
        {whatsApp}
        <button
          type="button"
          onClick={() => void ask()}
          disabled={sending}
          className="w-full rounded-xl border border-line-strong px-4 py-2.5 text-sm font-semibold text-secondary transition-colors hover:bg-raised disabled:opacity-50"
        >
          {sending ? t.coachAccess.requesting : t.coachAccess.requestAgain}
        </button>
        {errorLine}
      </>
    )
  }

  return (
    <>
      <div>
        <p className="text-sm font-semibold text-fg">{t.profileMenu.coachTitle}</p>
        <p className="text-xs text-muted">{t.coachAccess.body}</p>
      </div>
      <button
        type="button"
        onClick={() => void ask()}
        disabled={!profile || sending}
        className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {sending ? t.coachAccess.requesting : profile ? t.coachAccess.request : t.profileMenu.loadingProfile}
      </button>
      {errorLine}
    </>
  )
}
