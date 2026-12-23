import { useState } from 'react'
import { useInstallPromptStore } from '../stores/installPromptStore'
import { isIosPlatform, type InstallPlatform } from '../utils/installPlatform'
import { useOfflineQueueStore } from '../stores/offlineQueueStore'
import { InstallInstructions } from './InstallInstructions'
import { useT } from '../i18n/useT'

interface InstallCardProps {
  platform: InstallPlatform
  /** "Not now" (banner only); the profile menu entry has no snooze */
  onDismiss?: () => void
}

/**
 * The install offer: one tap on Chromium, numbered steps elsewhere (P22.1, P40.3). On iPhone/iPad it
 * warns that the home-screen app starts signed out, and asks to sync waiting workouts first,
 * because iOS keeps that app's storage apart from the browser's.
 */
export function InstallCard({ platform, onDismiss }: InstallCardProps) {
  const t = useT()
  const promptInstall = useInstallPromptStore((s) => s.promptInstall)
  const pendingCount = useOfflineQueueStore((s) => s.pendingSessions.length)
  const isSyncing = useOfflineQueueStore((s) => s.isSyncing)
  const syncPending = useOfflineQueueStore((s) => s.syncPending)
  const [busy, setBusy] = useState(false)
  const ios = isIosPlatform(platform)

  const install = async () => {
    setBusy(true)
    try {
      await promptInstall()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3">
        <img src="/icons/icon-192.png" alt="" className="h-10 w-10 shrink-0 rounded-xl" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-fg">{t.install.title}</p>
          <p className="text-xs text-muted">{t.install.body}</p>
        </div>
      </div>
      {platform !== 'prompt' && <InstallInstructions platform={platform} />}
      {ios && pendingCount > 0 && (
        <div data-testid="install-pending-sync" className="flex items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-warning-soft">
          <span className="min-w-0">{t.install.pendingBeforeInstall(pendingCount)}</span>
          <button
            type="button"
            onClick={() => void syncPending()}
            disabled={isSyncing}
            className="shrink-0 rounded-lg bg-tint/10 px-3 py-1 font-semibold text-fg transition-colors hover:bg-tint/20 disabled:opacity-50"
          >
            {t.shell.syncNow}
          </button>
        </div>
      )}
      {ios && <p data-testid="install-ios-note" className="text-xs text-subtle">{t.install.iosSignInAgain}</p>}
      <div className="flex gap-2">
        {platform === 'prompt' && (
          <button
            type="button"
            onClick={() => void install()}
            disabled={busy}
            className="flex-1 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-50"
          >
            {t.install.title}
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-lg px-3 py-2 text-xs font-semibold text-tertiary transition-colors hover:bg-tint/10"
          >
            {t.install.notNow}
          </button>
        )}
      </div>
    </div>
  )
}

/** Shown on each mode's home page to anyone signed in, until installed or snoozed (P40.2). */
export function InstallBanner({ platform }: { platform: InstallPlatform }) {
  const t = useT()
  const dismiss = useInstallPromptStore((s) => s.dismiss)
  return (
    <section
      aria-label={t.install.title}
      data-testid="install-banner"
      className="mb-4 max-w-lg rounded-xl border border-blue-500/30 bg-blue-500/10 p-4"
    >
      <InstallCard platform={platform} onDismiss={() => dismiss()} />
    </section>
  )
}
