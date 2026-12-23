/**
 * How this browser can install the app (P22.1, P40.3). Pure: callers pass the user agent and flags,
 * so every browser can be tested without a real one.
 * - 'prompt': Chromium (Chrome, Edge, Samsung Internet…) fired `beforeinstallprompt`; one tap installs.
 * - 'ios-safari': iPhone/iPad Safari: Share (or ⋯ → Share) → Add to Home Screen (iOS 26 hides Share behind ⋯).
 * - 'ios-chrome': Chrome on iPhone/iPad: Share in the address bar (or ⋯ → Share) → Add to Home Screen.
 * - 'ios': any other iPhone/iPad browser (Firefox, Edge…): generic Share → Add to Home Screen.
 * - 'android-chrome': Chrome, Edge… on Android without the one-tap prompt: menu → Install app.
 * - 'samsung': Samsung Internet without the prompt: menu (bottom) → Add page to → Home screen.
 * - 'firefox-android': menu → Install.
 * - 'desktop-chromium': Chrome or Edge on a computer without the prompt: the address bar's install icon.
 * - 'mac-safari': File → Add to Dock (Safari 17+).
 * - 'desktop-firefox': can't install; the card says so and suggests another browser.
 * - null: no known way (an app's built-in browser, other desktop browsers), so nothing is offered.
 * Chromium also holds its prompt back once the app is installed, so a device that installed it
 * before P22.1 (which remembers installs) may see the steps once more until "Not now".
 */
export type InstallPlatform =
  | 'prompt'
  | 'ios-safari'
  | 'ios-chrome'
  | 'ios'
  | 'android-chrome'
  | 'samsung'
  | 'firefox-android'
  | 'desktop-chromium'
  | 'mac-safari'
  | 'desktop-firefox'

/** Every platform, for checks that each has its text in every language */
export const INSTALL_PLATFORMS: readonly InstallPlatform[] = [
  'prompt', 'ios-safari', 'ios-chrome', 'ios', 'android-chrome', 'samsung', 'firefox-android', 'desktop-chromium', 'mac-safari', 'desktop-firefox',
]

/** Platforms whose card explains it can't install here, instead of listing steps */
export const CANNOT_INSTALL: ReadonlySet<InstallPlatform> = new Set(['desktop-firefox'])

/** iPhone/iPad: the home-screen app keeps its own storage, apart from the browser's */
export const isIosPlatform = (p: InstallPlatform | null): boolean => p === 'ios-safari' || p === 'ios-chrome' || p === 'ios'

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
  if (/Android/.test(ua)) {
    if (/Firefox\//.test(ua)) return 'firefox-android'
    // An app's built-in browser (Instagram, WhatsApp…) can't install; sign-in already sends people out (ADR 55)
    if (/; wv\)|FBAN|FBAV|Instagram|Line\/|TikTok|musical_ly/.test(ua)) return null
    if (/SamsungBrowser\//.test(ua)) return 'samsung'
    if (/Chrome\//.test(ua) && !/OPR\//.test(ua)) return 'android-chrome'
    return null
  }
  if (isMac && /Safari\//.test(ua) && !/Chrome|Chromium|CriOS|Edg|Firefox|OPR/.test(ua)) return 'mac-safari'
  if (/Firefox\//.test(ua)) return 'desktop-firefox'
  // Chrome and Edge on Windows, Mac, Linux and ChromeOS; not Opera, which can't install
  if (/Chrome\//.test(ua) && !/OPR\/|Mobile/.test(ua)) return 'desktop-chromium'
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
  /** Epoch ms of the last "Not now", or null */
  dismissedAt: number | null
  platform: InstallPlatform | null
  now: number
}

/** Whether the automatic install banner is due (the profile menu entry ignores timing). Where it shows is `selectNotice`'s job. */
export function shouldShowInstallBanner(g: InstallPromptGate): boolean {
  if (g.standalone || g.installed || !g.platform) return false
  return g.dismissedAt == null || g.now - g.dismissedAt >= INSTALL_SNOOZE_MS
}
