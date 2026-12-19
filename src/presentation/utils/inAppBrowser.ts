/**
 * In-app browsers (P38.1): a link opened inside Instagram, Facebook, TikTok… loads in that app's
 * own browser. Google refuses to sign in there ("Error 403: disallowed_useragent"), the app can't
 * be installed from it, and whatever it stores stays inside that app. So the sign-in pages offer
 * to open Reptor in the phone's real browser instead.
 */
export type InAppApp = 'instagram' | 'facebook' | 'messenger' | 'tiktok' | 'linkedin' | 'webview'
export type MobileOs = 'ios' | 'android' | 'other'

export interface InAppBrowser {
  app: InAppApp
  os: MobileOs
}

const osOf = (ua: string): MobileOs => (/iPhone|iPad|iPod/i.test(ua) ? 'ios' : /Android/i.test(ua) ? 'android' : 'other')

/**
 * Only apps that name themselves in the user agent, plus Android's generic WebView marker ("; wv)").
 * iOS has no generic marker we can trust: the installed app (home screen) looks like a webview too.
 */
export function detectInAppBrowser(ua: string = typeof navigator === 'undefined' ? '' : navigator.userAgent): InAppBrowser | null {
  const os = osOf(ua)
  if (/Instagram/i.test(ua)) return { app: 'instagram', os }
  if (/FBAN\/Messenger|MessengerForiOS|MessengerLite|Orca-Android/i.test(ua)) return { app: 'messenger', os }
  if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)) return { app: 'facebook', os }
  if (/musical_ly|BytedanceWebview|TikTok|trill_/i.test(ua)) return { app: 'tiktok', os }
  if (/LinkedInApp/i.test(ua)) return { app: 'linkedin', os }
  if (os === 'android' && /; wv\)/.test(ua)) return { app: 'webview', os }
  return null
}

/** Android: opens the same address in Chrome, or in the default browser if Chrome isn't there */
export const androidBrowserIntent = (url: URL): string =>
  `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=${url.protocol.replace(':', '')};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url.href)};end`

/** iPhone (iOS 17+): asks iOS to open the address in Safari. Some in-app browsers ignore it, so the page also explains the menu path. */
export const iosSafariUrl = (url: URL): string => `x-safari-${url.href}`
