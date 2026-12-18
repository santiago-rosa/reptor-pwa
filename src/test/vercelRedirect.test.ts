import { describe, it, expect } from 'vitest'
import raw from '../../vercel.json?raw'

// Since P37.2 the app lives only on reptor.app (Cloudflare, ADR 54). The old Vercel address keeps
// one job: every path, invite links included, goes to the same path on reptor.app, so links
// already handed out keep working (Epic 37, rule 3).
interface Redirect {
  source: string
  destination: string
  permanent?: boolean
}
const config = JSON.parse(raw) as { redirects?: Redirect[]; rewrites?: unknown[]; git?: { deploymentEnabled?: boolean } }

// The one rule is "/:path*" → "https://reptor.app/:path*"; resolve it for a path
const target = (path: string) => {
  const rule = (config.redirects ?? []).find((r) => r.source === '/:path*')
  return rule ? rule.destination.replace(':path*', path.replace(/^\//, '')) : null
}

describe('vercel.json: the old address redirects to reptor.app', () => {
  it.each(['/', '/join/AbC123xyz', '/gym/join/MEMBER123456', '/routines', '/sw.js'])('sends %s to the same path on reptor.app', (path) => {
    expect(target(path)).toBe(`https://reptor.app${path}`)
  })

  it('is permanent and serves nothing else', () => {
    expect(config.redirects).toHaveLength(1)
    expect(config.redirects?.[0]?.permanent).toBe(true)
    expect(config.rewrites).toBeUndefined()
  })

  it('keeps every Vercel git deploy off', () => {
    expect(config.git?.deploymentEnabled).toBe(false)
  })
})
