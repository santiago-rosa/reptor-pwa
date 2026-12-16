import { describe, it, expect, beforeEach } from 'vitest'
import { athleteReturnPath, forgetAthletePath, rememberAthletePath } from '../modeMemory'
import { resetUserStores } from '../../stores/authStore'

describe('where switching back to athlete mode lands (P31.2)', () => {
  beforeEach(() => sessionStorage.clear())

  it('is Routines until an athlete page has been visited', () => {
    expect(athleteReturnPath()).toBe('/routines')
  })

  it('is the last main athlete page, including a detail page', () => {
    rememberAthletePath('/progress')
    rememberAthletePath('/history/abc')
    expect(athleteReturnPath()).toBe('/history/abc')
  })

  it('ignores Profile, invite links and lookalike paths', () => {
    rememberAthletePath('/history')
    for (const path of ['/profile', '/join/XYZ', '/session', '/routinesX']) rememberAthletePath(path)
    expect(athleteReturnPath()).toBe('/history')
  })

  it('is forgotten on sign-out', () => {
    rememberAthletePath('/progress')
    forgetAthletePath()
    expect(athleteReturnPath()).toBe('/routines')
    rememberAthletePath('/progress')
    resetUserStores()
    expect(athleteReturnPath()).toBe('/routines')
  })
})
