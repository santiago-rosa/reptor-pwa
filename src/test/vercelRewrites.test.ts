import { describe, it, expect } from 'vitest'
import raw from '../../vercel.json?raw'

// Deep links (invite links above all) are opened on phones that don't have the service worker
// yet, so the server itself must answer /join/<code> with the app. Without the rewrite, Vercel
// returned 404 "page not found" (2026-12-07). Vercel serves real files first, then rewrites.
interface Rewrite {
  source: string
  destination: string
}
const config = JSON.parse(raw) as { rewrites?: Rewrite[] }

// Vercel sources are path-to-regexp patterns; this one is a single regex group, so it maps
// directly to an anchored RegExp.
const servesApp = (path: string) =>
  (config.rewrites ?? []).some((r) => r.destination === '/index.html' && new RegExp(`^${r.source}$`).test(path))

describe('vercel.json SPA rewrite', () => {
  it.each(['/', '/join/AbC123xyz', '/login', '/register', '/routines', '/history/5f1c-uuid', '/trainer/clients/abc'])(
    'serves the app for %s',
    (path) => {
      expect(servesApp(path)).toBe(true)
    }
  )

  it.each(['/assets/index-abc123.js', '/sw.js', '/manifest.webmanifest', '/favicon.ico', '/icons/icon-192.png'])(
    'leaves files like %s alone, so a missing one is still a real 404',
    (path) => {
      expect(servesApp(path)).toBe(false)
    }
  )

  it('keeps every Vercel git deploy off: main deploys from CI after the migration, and previews are unused', () => {
    expect(JSON.parse(raw)).toMatchObject({ git: { deploymentEnabled: false } })
  })
})
