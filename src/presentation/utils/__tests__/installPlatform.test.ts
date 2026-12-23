import { describe, it, expect } from 'vitest'
import { detectInstallPlatform, isRunningStandalone, shouldShowInstallBanner, INSTALL_SNOOZE_MS } from '../installPlatform'

const UA = {
  iphoneSafari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  iphoneFirefox: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/127.0 Mobile/15E148 Safari/605.1.15',
  iphoneChrome: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0 Mobile/15E148 Safari/604.1',
  ipadOS: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
  macSafari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
  macChrome: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
  androidChrome: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36',
  androidFirefox: 'Mozilla/5.0 (Android 14; Mobile; rv:127.0) Gecko/127.0 Firefox/127.0',
  desktopFirefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:127.0) Gecko/20100101 Firefox/127.0',
  macFirefox: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.5; rv:127.0) Gecko/20100101 Firefox/127.0',
  windowsChrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  windowsEdge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0',
  chromebook: 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  operaDesktop: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 OPR/111.0.0.0',
  samsung: 'Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36',
  androidEdge: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 EdgA/126.0.0.0',
  androidWebview: 'Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36',
  androidInstagram: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 Instagram 340.0.0.0',
}

const detect = (userAgent: string, opts: { maxTouchPoints?: number; hasPrompt?: boolean } = {}) =>
  detectInstallPlatform({ userAgent, maxTouchPoints: opts.maxTouchPoints ?? 0, hasPrompt: opts.hasPrompt ?? false })

describe('detectInstallPlatform', () => {
  it('uses the one-tap prompt whenever Chromium offered one', () => {
    expect(detect(UA.androidChrome, { hasPrompt: true })).toBe('prompt')
    expect(detect(UA.macChrome, { hasPrompt: true })).toBe('prompt')
  })

  it('tells Safari, Chrome and other iPhone/iPad browsers apart', () => {
    expect(detect(UA.iphoneSafari)).toBe('ios-safari')
    expect(detect(UA.iphoneChrome)).toBe('ios-chrome')
    expect(detect(UA.iphoneFirefox)).toBe('ios')
    // iPadOS pretends to be a Mac, but has touch
    expect(detect(UA.ipadOS, { maxTouchPoints: 5 })).toBe('ios-safari')
  })

  it('gives menu steps on Firefox for Android and Add to Dock on Mac Safari', () => {
    expect(detect(UA.androidFirefox)).toBe('firefox-android')
    expect(detect(UA.macSafari)).toBe('mac-safari')
  })

  it('gives menu steps to Chromium on Android without the one-tap prompt (P40.3)', () => {
    expect(detect(UA.androidChrome)).toBe('android-chrome')
    expect(detect(UA.androidEdge)).toBe('android-chrome')
    expect(detect(UA.samsung)).toBe('samsung')
    // …and the one-tap button once Chromium offers it
    expect(detect(UA.samsung, { hasPrompt: true })).toBe('prompt')
  })

  it('points Chrome and Edge on a computer to the address bar (P40.3)', () => {
    expect(detect(UA.macChrome)).toBe('desktop-chromium')
    expect(detect(UA.windowsChrome)).toBe('desktop-chromium')
    expect(detect(UA.windowsEdge)).toBe('desktop-chromium')
    expect(detect(UA.chromebook)).toBe('desktop-chromium')
  })

  it("tells desktop Firefox it can't install, instead of showing nothing (P40.3)", () => {
    expect(detect(UA.desktopFirefox)).toBe('desktop-firefox')
    expect(detect(UA.macFirefox)).toBe('desktop-firefox')
  })

  it('offers nothing where there is no way to install', () => {
    expect(detect(UA.androidWebview)).toBeNull()
    expect(detect(UA.androidInstagram)).toBeNull()
    expect(detect(UA.operaDesktop)).toBeNull()
  })
})

describe('isRunningStandalone', () => {
  const win = (standaloneMedia: boolean, iosStandalone?: boolean) =>
    ({
      matchMedia: (q: string) => ({ matches: standaloneMedia && q === '(display-mode: standalone)' }),
      navigator: { standalone: iosStandalone },
    }) as unknown as Window

  it('detects the installed app on Android/desktop and on iOS', () => {
    expect(isRunningStandalone(win(true))).toBe(true)
    expect(isRunningStandalone(win(false, true))).toBe(true)
    expect(isRunningStandalone(win(false))).toBe(false)
  })
})

describe('shouldShowInstallBanner', () => {
  const now = 1_000_000_000_000
  const base = { standalone: false, installed: false, dismissedAt: null, platform: 'ios-safari' as const, now }

  it('is due on an installable browser, with no workout needed (P40.2)', () => {
    expect(shouldShowInstallBanner(base)).toBe(true)
  })

  it('never shows inside the installed app, after installing, or without a way to install', () => {
    expect(shouldShowInstallBanner({ ...base, standalone: true })).toBe(false)
    expect(shouldShowInstallBanner({ ...base, installed: true })).toBe(false)
    expect(shouldShowInstallBanner({ ...base, platform: null })).toBe(false)
  })

  it('respects "Not now" for two weeks', () => {
    expect(shouldShowInstallBanner({ ...base, dismissedAt: now - 1000 })).toBe(false)
    expect(shouldShowInstallBanner({ ...base, dismissedAt: now - INSTALL_SNOOZE_MS + 1 })).toBe(false)
    expect(shouldShowInstallBanner({ ...base, dismissedAt: now - INSTALL_SNOOZE_MS })).toBe(true)
  })
})
