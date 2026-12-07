import { useState } from 'react'
import { useInstallPromptStore } from '../stores/installPromptStore'
import { detectInstallPlatform, isRunningStandalone, shouldShowInstallBanner, type InstallPlatform } from '../utils/installPlatform'

export interface InstallPromptInfo {
  /** How this browser installs, or null when it can't (or the app is already installed) */
  platform: InstallPlatform | null
  /** The automatic banner: after a finished workout, not snoozed */
  showBanner: boolean
}

/** Combines the device's install state with the current browser (P22.1). */
export function useInstallPrompt(): InstallPromptInfo {
  const hasPrompt = useInstallPromptStore((s) => s.deferredPrompt != null)
  const hasFinishedWorkout = useInstallPromptStore((s) => s.hasFinishedWorkout)
  const dismissedAt = useInstallPromptStore((s) => s.dismissedAt)
  const installed = useInstallPromptStore((s) => s.installed)
  // The snooze is measured in days, so the time the screen opened is precise enough
  const [now] = useState(() => Date.now())

  const standalone = isRunningStandalone()
  const detected = detectInstallPlatform({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    hasPrompt,
  })
  const platform = standalone || installed ? null : detected
  const showBanner = shouldShowInstallBanner({ standalone, installed, hasFinishedWorkout, dismissedAt, platform, now })
  return { platform, showBanner }
}
