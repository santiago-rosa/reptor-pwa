import { describe, it, expect } from 'vitest'
import { androidBrowserIntent, detectInAppBrowser, iosSafariUrl } from '../inAppBrowser'

// Real-world user agents (versions shortened)
const UA = {
  instagramIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 334.0.4.32.98 (iPhone15,2; iOS 17_5; es_LA; es; scale=3.00; 1179x2556; 610462839)',
  instagramAndroid: 'Mozilla/5.0 (Linux; Android 14; SM-S911B Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/125.0.6422.165 Mobile Safari/537.36 Instagram 334.0.0.42.95 Android (34/14; 480dpi; 1080x2340; samsung; SM-S911B; dm1q; qcom; es_US; 612345678)',
  facebookIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/470.0.0.41.106;FBBV/612345678;FBDV/iPhone14,5;FBMD/iPhone;FBSN/iOS;FBSV/17.4;FBSS/3;FBLC/es_LA;FBOP/5]',
  facebookAndroid: 'Mozilla/5.0 (Linux; Android 13; moto g84 5G; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0.6367.179 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/466.0.0.53.109;]',
  messengerIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/MessengerForiOS;FBAV/460.0.0.39.109;FBBV/607868436;FBDV/iPhone15,2]',
  tiktokAndroid: 'Mozilla/5.0 (Linux; Android 12; SM-A325M Build/SP1A.210812.016; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.6099.230 Mobile Safari/537.36 trill_340204 JsSdk/1.0 NetType/WIFI Channel/googleplay AppName/musical_ly app_version/34.2.4 ByteLocale/es BytedanceWebview/d8a21c6',
  linkedinIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.29.9283',
  androidWebview: 'Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A.230805.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/116.0.0.0 Mobile Safari/537.36',
  safariIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  homeScreenIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
  chromeIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1',
  chromeAndroid: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.6478.71 Mobile Safari/537.36',
  chromeDesktop: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
}

describe('detectInAppBrowser (P38.1)', () => {
  it.each([
    ['instagramIos', 'instagram', 'ios'],
    ['instagramAndroid', 'instagram', 'android'],
    ['facebookIos', 'facebook', 'ios'],
    ['facebookAndroid', 'facebook', 'android'],
    ['messengerIos', 'messenger', 'ios'],
    ['tiktokAndroid', 'tiktok', 'android'],
    ['linkedinIos', 'linkedin', 'ios'],
    ['androidWebview', 'webview', 'android'],
  ] as const)('recognises %s', (key, app, os) => {
    expect(detectInAppBrowser(UA[key])).toEqual({ app, os })
  })

  it.each(['safariIos', 'homeScreenIos', 'chromeIos', 'chromeAndroid', 'chromeDesktop'] as const)(
    'leaves real browsers and the installed app alone: %s',
    (key) => {
      expect(detectInAppBrowser(UA[key])).toBeNull()
    }
  )
})

describe('opening the real browser', () => {
  const url = new URL('https://reptor.app/join/ABC123?x=1')

  it('Android: a Chrome intent for the same address, falling back to the default browser', () => {
    expect(androidBrowserIntent(url)).toBe(
      'intent://reptor.app/join/ABC123?x=1#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Freptor.app%2Fjoin%2FABC123%3Fx%3D1;end'
    )
  })

  it('iPhone: the x-safari- form of the same address', () => {
    expect(iosSafariUrl(url)).toBe('x-safari-https://reptor.app/join/ABC123?x=1')
  })
})
