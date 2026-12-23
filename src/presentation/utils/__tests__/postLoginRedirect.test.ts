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

  it('also remembers a gym link (P36.2), and nothing else under /gym', () => {
    expect(isRememberablePath('/gym/join/ABC123DEF456')).toBe(true)
    expect(isRememberablePath('/gyms/123')).toBe(false)
    expect(isRememberablePath('/gym/join/../../admin')).toBe(false)
    expect(isRememberablePath('/gym/gym/join/ABC')).toBe(false)
  })

  it('also remembers a coach invite link (P35.2), and nothing else under /coach', () => {
    expect(isRememberablePath('/coach/join/ABC123DEF456')).toBe(true)
    expect(isRememberablePath('/coach/ABC123')).toBe(false)
    expect(isRememberablePath('/coach/join/../../admin')).toBe(false)
    expect(isRememberablePath('/coach/gym/join/ABC')).toBe(false)
    expect(isRememberablePath('/trainer/join/ABC')).toBe(false)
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
