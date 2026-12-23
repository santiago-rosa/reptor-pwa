import { useState } from 'react'
import { useInstallPromptStore } from '../stores/installPromptStore'
import type { InstallPlatform } from '../utils/installPlatform'
import { InstallInstructions } from './InstallInstructions'
import { useT } from '../i18n/useT'

interface InstallCardProps {
  platform: InstallPlatform
  /** "Not now" (banner only); the profile menu entry has no snooze */
  onDismiss?: () => void
}

/** The install offer: one tap on Chromium, short steps elsewhere (P22.1). */
export function InstallCard({ platform, onDismiss }: InstallCardProps) {
  const t = useT()
  const promptInstall = useInstallPromptStore((s) => s.promptInstall)
  const [busy, setBusy] = useState(false)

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
