import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'
import { useProfileStore } from '../stores/profileStore'
import { useAdminStore } from '../stores/adminStore'
import { MyTrainersSection } from './MyTrainersSection'
import { InstallCard } from './InstallBanner'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { LanguageSwitch } from './LanguageSwitch'
import { useT } from '../i18n/useT'

interface ProfileMenuProps {
  isOpen: boolean
  onClose: () => void
}

const TRAINER_HOME = '/trainer/clients'

export function ProfileMenu({ isOpen, onClose }: ProfileMenuProps) {
  const navigate = useNavigate()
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

  // Admin mode entry (P33.1): asked once per session, only when the menu opens
  useEffect(() => {
    if (isOpen && user) void useAdminStore.getState().checkAccess()
  }, [isOpen, user])

  if (!isOpen || !user) return null

  const displayName = profile?.fullName || user.email || t.profileMenu.fallbackName

  const goToTrainerMode = () => {
    onClose()
    navigate(TRAINER_HOME)
  }

  const handleBecomeTrainer = async () => {
    setError(null)
    setEnabling(true)
    try {
      await enableTrainerMode()
      goToTrainerMode()
    } catch (err) {
      setError(err instanceof Error ? err.message : t.profileMenu.enableFailed)
    } finally {
      setEnabling(false)
    }
  }

  const handleSignOut = async () => {
    onClose()
    await signOut()
    navigate('/', { replace: true })
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.profileMenu.dialogLabel}
    >
      <div
        className="w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-gray-800 bg-gray-900 p-4 pb-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-gray-800 pb-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-600/20 text-sm font-bold text-blue-300">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{displayName}</p>
            {profile?.fullName && <p className="truncate text-xs text-gray-400">{user.email}</p>}
          </div>
          <button
            type="button"
            aria-label={t.profileMenu.closeLabel}
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-800 hover:text-white transition"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {profile?.isTrainer ? (
          <button
            type="button"
            onClick={goToTrainerMode}
            className="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-500 active:scale-[0.98]"
          >
            {t.profileMenu.switchToTrainer}
          </button>
        ) : (
          <div className="rounded-xl border border-gray-800 bg-gray-950/60 p-3 space-y-3">
            <div>
              <p className="text-sm font-semibold text-white">{t.profileMenu.coachTitle}</p>
              <p className="text-xs text-gray-400">{t.profileMenu.coachBody}</p>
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
          </div>
        )}

        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              onClose()
              navigate('/admin')
            }}
            className="w-full rounded-xl border border-amber-500/30 px-4 py-2.5 text-sm font-semibold text-amber-300 transition-colors hover:bg-amber-500/10"
          >
            {t.admin.openAdmin}
          </button>
        )}

        <LanguageSwitch />

        <MyTrainersSection />

        {installPlatform && (
          <div data-testid="profile-install" className="rounded-xl border border-gray-800 bg-gray-950/60 p-3">
            <InstallCard platform={installPlatform} />
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleSignOut()}
          disabled={authLoading}
          className="w-full rounded-xl border border-red-500/30 px-4 py-2.5 text-sm font-semibold text-red-300 transition-colors hover:bg-red-500/10 disabled:opacity-50"
        >
          {t.common.signOut}
        </button>
      </div>
    </div>
  )
}
