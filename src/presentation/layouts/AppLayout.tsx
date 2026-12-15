import { useEffect } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ModeSwitch } from '../components/ModeSwitch'
import { useProfileStore } from '../stores/profileStore'
import { rememberAthletePath } from '../utils/modeMemory'
import { BottomNav } from '../components/BottomNav'
import { useWorkoutSessionStore } from '../stores/workoutSessionStore'
import { useOfflineQueueStore } from '../stores/offlineQueueStore'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { InstallBanner } from '../components/InstallBanner'
import { useErrorText, useT } from '../i18n/useT'

export function AppLayout() {
  const t = useT()
  const errorOf = useErrorText()
  const navigate = useNavigate()
  const activeSession = useWorkoutSessionStore((s) => s.activeSession)
  const isOnline = useOnlineStatus()
  const pendingCount = useOfflineQueueStore((s) => s.pendingSessions.length)
  const isSyncing = useOfflineQueueStore((s) => s.isSyncing)
  const syncError = useOfflineQueueStore((s) => s.syncError)
  const syncPending = useOfflineQueueStore((s) => s.syncPending)
  const install = useInstallPrompt()
  const isTrainer = useProfileStore((s) => s.profile?.isTrainer ?? false)
  const { pathname } = useLocation()

  // Switching back from Trainer Mode returns here (P31.2)
  useEffect(() => rememberAthletePath(pathname), [pathname])

  const showStatusBanner = !isOnline || isSyncing || pendingCount > 0 || syncError != null

  return (
    <div className="flex flex-col min-h-screen bg-gray-950 text-white pb-20">
      <main className="flex-1 max-w-md w-full mx-auto px-4 py-6">
        {/* Coaches see which mode they're in, and switch in one tap (P31.2) */}
        {isTrainer && (
          <div className="mb-4 flex justify-end">
            <ModeSwitch current="athlete" />
          </div>
        )}
        {showStatusBanner && (
          <div
            data-testid="offline-sync-banner"
            className={`mb-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${
              isSyncing
                ? 'border-blue-500/30 bg-blue-500/10 text-blue-200'
                : syncError && isOnline
                  ? 'border-red-500/30 bg-red-500/10 text-red-200'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
            }`}
          >
            <div className="min-w-0 flex items-center gap-2">
              {isSyncing ? (
                <div className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-blue-400 border-t-transparent animate-spin" />
              ) : (
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    syncError && isOnline ? 'bg-red-400' : 'bg-amber-400'
                  }`}
                />
              )}
              <div className="min-w-0">
                {isSyncing ? (
                  <p className="font-semibold text-blue-200">
                    {t.shell.syncing(pendingCount)}
                  </p>
                ) : !isOnline ? (
                  <>
                    <p className="font-semibold text-amber-200">
                      {t.shell.offlineMode}
                      {pendingCount > 0 && t.shell.pendingSuffix(pendingCount)}
                    </p>
                    {pendingCount === 0 && (
                      <p className="text-[11px] text-amber-300/80">
                        {t.shell.queuedLocally}
                      </p>
                    )}
                  </>
                ) : syncError ? (
                  <>
                    <p className="font-semibold text-red-200">
                      {t.shell.syncFailed}
                      {pendingCount > 0 && t.shell.pendingCount(pendingCount)}
                    </p>
                    <p className="truncate text-[11px] text-red-300/80">{errorOf(syncError)}</p>
                  </>
                ) : (
                  <p className="font-semibold text-amber-200">
                    {t.shell.pendingSync(pendingCount)}
                  </p>
                )}
              </div>
            </div>

            {isOnline && !isSyncing && (syncError != null || pendingCount > 0) && (
              <button
                type="button"
                onClick={() => void syncPending()}
                className="shrink-0 rounded-lg bg-white/10 px-3 py-1 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
              >
                {t.shell.syncNow}
              </button>
            )}
          </div>
        )}

        {activeSession && (
          <div
            data-testid="resume-workout-banner"
            className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-3"
          >
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wider text-blue-400">
                {t.shell.workoutInProgress}
              </p>
              <p className="truncate text-sm font-semibold text-white">
                {activeSession.title}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/session')}
              className="shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 transition-colors"
            >
              {t.shell.resume}
            </button>
          </div>
        )}
        {install.showBanner && install.platform && <InstallBanner platform={install.platform} />}
        <Outlet />
      </main>
      <BottomNav />
    </div>
  )
}
