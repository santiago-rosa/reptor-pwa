import { describe, it, expect } from 'vitest'
import raw from '../../wrangler.jsonc?raw'

// Cloudflare hosting (Epic 37, ADR 54). Like vercel.json's rewrite (ADR 23), every app route must
// be answered with the app, because a phone without the service worker yet asks the server for
// /join/<code> or /gym/join/<code>. The deploy job smoke-checks a deep link on the live Worker too.
const config = JSON.parse(raw.replace(/^\s*\/\/.*$/gm, '')) as {
  name?: string
  main?: string
  assets?: { directory?: string; not_found_handling?: string }
  workers_dev?: boolean
}

describe('wrangler.jsonc (Cloudflare hosting)', () => {
  it('serves the built app as static assets, with no server code', () => {
    expect(config.assets?.directory).toBe('./dist')
    expect(config.main).toBeUndefined()
  })

  it('answers every app route with index.html (single-page routing)', () => {
    expect(config.assets?.not_found_handling).toBe('single-page-application')
  })

  it('keeps the workers.dev address on, as a fallback for checking a deploy', () => {
    expect(config.workers_dev).toBe(true)
  })

  it('declares no domains: reptor.app is attached in the dashboard, and a list here would replace it on deploy', () => {
    expect(raw.replace(/^\s*\/\/.*$/gm, '')).not.toMatch(/"routes"|"route"|custom_domain/)
  })
})
