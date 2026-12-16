import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'
import { useProfileStore } from '../stores/profileStore'
import { useAdminStore } from '../stores/adminStore'
import { MyTrainersSection } from '../components/MyTrainersSection'
import { InstallCard } from '../components/InstallBanner'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { LanguageSwitch } from '../components/LanguageSwitch'
import { ThemeSwitch } from '../components/ThemeSwitch'
import { useT } from '../i18n/useT'
import { TRAINER_HOME } from '../utils/modeMemory'
import { supportWhatsAppUrl } from '../utils/support'
import { BetaTag } from '../components/BetaTag'

function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border border-line bg-surface p-4">
      {title && <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">{title}</h2>}
      {children}
    </section>
  )
}

/**
 * `/profile` (P31.1): account, coaching, admin, language, trainers, install and sign out, as a page
 * of its own instead of the old pop-up. Reached from the bottom nav and from Trainer Mode. The back
 * arrow returns to where the user was (an installed iPhone app has no browser back button).
 */
export function ProfilePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const user = useAuthStore((s) => s.user)
  const signOut = useAuthStore((s) => s.signOut)
  const authLoading = useAuthStore((s) => s.loading)
  const profile = useProfileStore((s) => s.profile)
  const enableTrainerMode = useProfileStore((s) => s.enableTrainerMode)
  const [enabling, setEnabling] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { platform: installPlatform } = useInstallPrompt()
  const isAdmin = useAdminStore((s) => s.isAdmin)
  const t = useT()

  // Admin mode entry (P33.1): asked once per session, when the profile is opened
  useEffect(() => {
    if (user) void useAdminStore.getState().checkAccess()
  }, [user])

  if (!user) return null

  const displayName = profile?.fullName || user.email || t.profileMenu.fallbackName
  // Help & feedback (P34.3): WhatsApp, prefilled with the account so the reply can find it
  const helpUrl = supportWhatsAppUrl(t.support.prefill(user.email ?? ''))

  // Opened straight from a link, there's nothing to go back to: land on the athlete home
  const goBack = () => (location.key === 'default' ? navigate('/routines') : navigate(-1))

  const handleBecomeTrainer = async () => {
    setError(null)
    setEnabling(true)
    try {
      await enableTrainerMode()
      navigate(TRAINER_HOME)
    } catch (err) {
      setError(err instanceof Error ? err.message : t.profileMenu.enableFailed)
    } finally {
      setEnabling(false)
    }
  }

  const handleSignOut = async () => {
    await signOut()
    navigate('/', { replace: true })
  }

  return (
    <div className="space-y-4 pb-8">
      <header className="flex items-center gap-2">
        <button
          type="button"
          onClick={goBack}
          aria-label={t.common.back}
          className="-ml-1 rounded-lg p-1 text-muted hover:bg-raised hover:text-fg"
        >
          <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="text-xl font-bold tracking-tight text-fg">{t.profileMenu.pageTitle}</h1>
      </header>

      <Section>
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-600/20 text-base font-bold text-blue-300">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-semibold text-fg">{displayName}</p>
            {profile?.fullName && <p className="truncate text-sm text-muted">{user.email}</p>}
          </div>
        </div>
      </Section>

      <Section title={t.profileMenu.coaching}>
        {profile?.isTrainer ? (
          <>
            <p className="text-sm text-muted">{t.profileMenu.trainerModeOn}</p>
            <button
              type="button"
              onClick={() => navigate(TRAINER_HOME)}
              className="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-500 active:scale-[0.98]"
            >
              {t.profileMenu.switchToTrainer}
            </button>
          </>
        ) : (
          <>
            <div>
              <p className="text-sm font-semibold text-fg">{t.profileMenu.coachTitle}</p>
              <p className="text-xs text-muted">{t.profileMenu.coachBody}</p>
            </div>
            <button
              type="button"
              onClick={() => void handleBecomeTrainer()}
              disabled={!profile || enabling}
              className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {enabling ? t.profileMenu.enabling : profile ? t.profileMenu.becomeTrainer : t.profileMenu.loadingProfile}
            </button>
            {error && (
              <p role="alert" className="text-xs text-red-400">
                {error}
              </p>
            )}
          </>
        )}
        {isAdmin && (
          <button
            type="button"
            onClick={() => navigate('/admin')}
            className="w-full rounded-xl border border-amber-500/30 px-4 py-2.5 text-sm font-semibold text-warning transition-colors hover:bg-amber-500/10"
          >
            {t.admin.openAdmin}
          </button>
        )}
      </Section>

      <Section>
        <LanguageSwitch />
        <ThemeSwitch />
      </Section>

      {/* Hidden while it has nothing to show (loading, offline) */}
      <div className="rounded-2xl border border-line bg-surface p-4 empty:hidden">
        <MyTrainersSection />
      </div>

      {installPlatform && (
        <div data-testid="profile-install" className="rounded-2xl border border-line bg-surface p-4">
          <InstallCard platform={installPlatform} />
        </div>
      )}

      <Section title={t.support.helpTitle}>
        {helpUrl && (
          <>
            <p className="text-sm text-muted">{t.support.helpBody}</p>
            <a
              href={helpUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full rounded-xl bg-green-600 px-4 py-2.5 text-center text-sm font-semibold text-white transition-colors hover:bg-green-700"
            >
              {t.support.helpButton}
            </a>
          </>
        )}
        <Link
          to="/privacy"
          className="flex items-center justify-between text-sm font-medium text-fg hover:text-blue-400"
        >
          {t.legal.linkLabel}
          <svg className="h-4 w-4 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </Link>
      </Section>

      <button
        type="button"
        onClick={() => void handleSignOut()}
        disabled={authLoading}
        className="w-full rounded-xl border border-red-500/30 px-4 py-3 text-sm font-semibold text-red-300 transition-colors hover:bg-red-500/10 disabled:opacity-50"
      >
        {t.common.signOut}
      </button>

      <p className="flex items-center justify-center gap-2 text-xs text-subtle">
        Reptor <BetaTag /> · {t.support.freeDuringBeta}
      </p>
    </div>
  )
}
