import { describe, it, expect } from 'vitest'
import { authRedirectUrl } from '../authOptions'

describe('authRedirectUrl (P37.1)', () => {
  it('returns to the address the app is open on, whatever the host', () => {
    expect(authRedirectUrl('https://reptor.app')).toBe('https://reptor.app/')
    expect(authRedirectUrl('https://reptor-pwa.vercel.app')).toBe('https://reptor-pwa.vercel.app/')
    expect(authRedirectUrl()).toBe(`${window.location.origin}/`)
  })
})
