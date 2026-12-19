import { useState } from 'react'
import { androidBrowserIntent, iosSafariUrl, type InAppBrowser } from '../utils/inAppBrowser'
import { useT } from '../i18n/useT'

/**
 * Shown instead of "Continue with Google" inside Instagram, Facebook… (P38.1): Google refuses to
 * sign in there. Offers the real browser, keeping the address (an invite link survives the jump).
 */
export function InAppBrowserNotice({ browser, url }: { browser: InAppBrowser; url: URL }) {
  const t = useT()
  const n = t.inAppBrowser
  const [copied, setCopied] = useState<'ok' | 'failed' | null>(null)
  const appName = n.appNames[browser.app] ?? n.appNames.webview ?? browser.app

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url.href)
      setCopied('ok')
    } catch {
      setCopied('failed')
    }
  }

  const primary = 'block w-full rounded bg-blue-600 px-4 py-2 text-center font-bold text-white hover:bg-blue-700'
  const secondary = 'w-full rounded border border-line-strong px-4 py-2 text-sm font-semibold text-secondary hover:bg-surface'

  return (
    <section aria-labelledby="in-app-title" data-testid="in-app-browser" className="w-full space-y-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-left">
      <h2 id="in-app-title" className="text-base font-semibold text-fg">
        {n.title}
      </h2>
      <p className="text-sm text-secondary">{n.body(appName)}</p>
      {browser.os === 'android' && (
        <a href={androidBrowserIntent(url)} className={primary}>
          {n.openInChrome}
        </a>
      )}
      {browser.os === 'ios' && (
        <>
          <a href={iosSafariUrl(url)} className={primary}>
            {n.openInSafari}
          </a>
          <p className="text-sm text-secondary">{n.iosSteps}</p>
        </>
      )}
      {browser.os === 'other' && <p className="text-sm text-secondary">{n.otherSteps}</p>}
      <button type="button" onClick={copy} className={secondary}>
        {n.copyLink}
      </button>
      {copied && (
        <p role="status" className="text-xs text-muted">
          {copied === 'ok' ? n.copied : n.copyFailed(url.href)}
        </p>
      )}
    </section>
  )
}
