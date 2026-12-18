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

// Vercel's "/:path*" doesn't match the bare root (found live, 2026-12-18: "/" kept serving the old
// app), so "/" has its own rule. Resolve a path the way the two rules do.
const target = (path: string) => {
  const rules = config.redirects ?? []
  if (path === '/') return rules.find((r) => r.source === '/')?.destination ?? null
  const rule = rules.find((r) => r.source === '/:path*')
  return rule ? rule.destination.replace(':path*', path.replace(/^\//, '')) : null
}

describe('vercel.json: the old address redirects to reptor.app', () => {
  it.each(['/', '/join/AbC123xyz', '/gym/join/MEMBER123456', '/routines', '/sw.js'])('sends %s to the same path on reptor.app', (path) => {
    expect(target(path)).toBe(`https://reptor.app${path}`)
  })

  it('is permanent and serves nothing else', () => {
    expect(config.redirects).toHaveLength(2)
    expect(config.redirects?.every((r) => r.permanent)).toBe(true)
    expect(config.rewrites).toBeUndefined()
  })

  it('keeps every Vercel git deploy off', () => {
    expect(config.git?.deploymentEnabled).toBe(false)
  })
})
