/**
 * How this browser can install the app (P22.1). Pure: callers pass the user agent and flags,
 * so every browser can be tested without a real one.
 * - 'prompt': Chromium (Chrome, Edge, Samsung Internet…) fired `beforeinstallprompt`; one tap installs.
 * - 'ios-safari': iPhone/iPad Safari: ⋯ or Share → Add to Home Screen (iOS 26 hides Share behind ⋯).
 * - 'ios-chrome': Chrome on iPhone/iPad: Share in the address bar (or ⋯ → Share) → Add to Home Screen.
 * - 'ios': any other iPhone/iPad browser (Firefox, Edge…): generic Share → Add to Home Screen.
 * - 'firefox-android': menu → Install.
 * - 'mac-safari': File → Add to Dock (Safari 17+).
 * - null: no known way (e.g. desktop Firefox), so nothing is offered.
 */
export type InstallPlatform = 'prompt' | 'ios-safari' | 'ios-chrome' | 'ios' | 'firefox-android' | 'mac-safari'

export interface InstallEnvironment {
  userAgent: string
  /** navigator.maxTouchPoints: iPadOS reports a Mac user agent, but with touch */
  maxTouchPoints: number
  /** A deferred `beforeinstallprompt` event is available */
  hasPrompt: boolean
}

export function detectInstallPlatform({ userAgent: ua, maxTouchPoints, hasPrompt }: InstallEnvironment): InstallPlatform | null {
  if (hasPrompt) return 'prompt'
  const isMac = /Macintosh/.test(ua)
  if (/iPhone|iPad|iPod/.test(ua) || (isMac && maxTouchPoints > 1)) {
    if (/CriOS\//.test(ua)) return 'ios-chrome'
    // Every other iOS browser brands itself (FxiOS, EdgiOS, OPiOS…); plain Safari doesn't
    if (/Safari\//.test(ua) && !/FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|YaBrowser|DuckDuckGo|Brave/.test(ua)) return 'ios-safari'
    return 'ios'
  }
  if (/Android/.test(ua) && /Firefox\//.test(ua)) return 'firefox-android'
  if (isMac && /Safari\//.test(ua) && !/Chrome|Chromium|CriOS|Edg|Firefox|OPR/.test(ua)) return 'mac-safari'
  return null
}

/** Running as the installed app (Android/desktop display-mode, or iOS home-screen launch). */
export function isRunningStandalone(win: Pick<Window, 'matchMedia' | 'navigator'> = window): boolean {
  const media = typeof win.matchMedia === 'function' && win.matchMedia('(display-mode: standalone)').matches
  return media || (win.navigator as Navigator & { standalone?: boolean }).standalone === true
}

/** After "Not now", the prompt stays away this long. */
export const INSTALL_SNOOZE_MS = 14 * 24 * 60 * 60 * 1000

export interface InstallPromptGate {
  standalone: boolean
  installed: boolean
  /** This device has finished at least one workout */
  hasFinishedWorkout: boolean
  /** Epoch ms of the last "Not now", or null */
  dismissedAt: number | null
  platform: InstallPlatform | null
  now: number
}

/** Whether the automatic install banner should show (the profile menu entry ignores timing). */
export function shouldShowInstallBanner(g: InstallPromptGate): boolean {
  if (g.standalone || g.installed || !g.platform || !g.hasFinishedWorkout) return false
  return g.dismissedAt == null || g.now - g.dismissedAt >= INSTALL_SNOOZE_MS
}
