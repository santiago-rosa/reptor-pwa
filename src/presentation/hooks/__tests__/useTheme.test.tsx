import { describe, it, expect, beforeEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useTheme } from '../useTheme'
import { useDisplayPrefsStore } from '../../stores/displayPrefsStore'

function mockSystem(dark: boolean) {
  const listeners = new Set<() => void>()
  const query = {
    matches: dark,
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  }
  vi.stubGlobal('matchMedia', vi.fn(() => query))
  return {
    listeners,
    set(next: boolean) {
      query.matches = next
      listeners.forEach((fn) => fn())
    },
  }
}

describe('useTheme (P32.2)', () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
    document.head.innerHTML = '<meta name="theme-color" content="#030712" />'
    useDisplayPrefsStore.setState({ theme: 'dark' })
  })

  it('applies the chosen theme and switches when the choice changes', () => {
    mockSystem(false)
    renderHook(() => useTheme())
    expect(document.documentElement.dataset.theme).toBe('dark')
    act(() => useDisplayPrefsStore.getState().setTheme('light'))
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#f3f4f6')
  })

  it('follows the phone live with "System", and stops listening otherwise', () => {
    const system = mockSystem(true)
    useDisplayPrefsStore.setState({ theme: 'system' })
    renderHook(() => useTheme())
    expect(document.documentElement.dataset.theme).toBe('dark')
    act(() => system.set(false))
    expect(document.documentElement.dataset.theme).toBe('light')
    act(() => useDisplayPrefsStore.getState().setTheme('dark'))
    expect(system.listeners.size).toBe(0)
    expect(document.documentElement.dataset.theme).toBe('dark')
  })
})
