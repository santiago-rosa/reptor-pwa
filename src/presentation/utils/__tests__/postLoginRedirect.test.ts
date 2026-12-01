import { describe, it, expect, beforeEach } from 'vitest'
import {
  rememberPostLoginRedirect,
  peekPostLoginRedirect,
  clearPostLoginRedirect,
  isRememberablePath,
} from '../postLoginRedirect'

describe('postLoginRedirect', () => {
  beforeEach(() => localStorage.clear())

  it('only remembers join links', () => {
    expect(isRememberablePath('/join/ABC123')).toBe(true)
    expect(isRememberablePath('/routines')).toBe(false)
    expect(isRememberablePath('/join/../admin')).toBe(false)
    expect(isRememberablePath('//evil.example.com')).toBe(false)

    rememberPostLoginRedirect('/routines')
    expect(peekPostLoginRedirect()).toBeNull()
  })

  it('remembers, peeks without consuming, and clears', () => {
    rememberPostLoginRedirect('/join/ABC123')
    expect(peekPostLoginRedirect()).toBe('/join/ABC123')
    expect(peekPostLoginRedirect()).toBe('/join/ABC123')
    clearPostLoginRedirect()
    expect(peekPostLoginRedirect()).toBeNull()
  })

  it('expires after a day', () => {
    rememberPostLoginRedirect('/join/ABC123')
    expect(peekPostLoginRedirect(Date.now() + 25 * 60 * 60 * 1000)).toBeNull()
  })

  it('ignores tampered storage', () => {
    localStorage.setItem('reptor:postLoginRedirect', JSON.stringify({ path: 'https://evil.example', at: Date.now() }))
    expect(peekPostLoginRedirect()).toBeNull()
    localStorage.setItem('reptor:postLoginRedirect', 'not json')
    expect(peekPostLoginRedirect()).toBeNull()
  })
})
