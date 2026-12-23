import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useInstallPromptStore, listenForInstallPrompt, INSTALL_PROMPT_KEY } from '../installPromptStore'

const fakePrompt = (outcome: 'accepted' | 'dismissed') => {
  const event = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
    prompt: ReturnType<typeof vi.fn>
    userChoice: Promise<{ outcome: string }>
  }
  event.prompt = vi.fn().mockResolvedValue(undefined)
  event.userChoice = Promise.resolve({ outcome })
  return event
}

describe('installPromptStore', () => {
  beforeEach(() => {
    localStorage.clear()
    useInstallPromptStore.setState({ deferredPrompt: null, dismissedAt: null, installed: false })
  })

  it('captures the browser install event and stops its own infobar', () => {
    listenForInstallPrompt()
    useInstallPromptStore.setState({ installed: true })
    const event = fakePrompt('accepted')
    window.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(useInstallPromptStore.getState().deferredPrompt).toBe(event)
    // Chromium only asks when the app isn't installed, so an old install was removed
    expect(useInstallPromptStore.getState().installed).toBe(false)

    window.dispatchEvent(new Event('appinstalled'))
    expect(useInstallPromptStore.getState()).toMatchObject({ installed: true, deferredPrompt: null })
  })

  it('installs in one tap and remembers it', async () => {
    const event = fakePrompt('accepted')
    useInstallPromptStore.setState({ deferredPrompt: event as never })
    await expect(useInstallPromptStore.getState().promptInstall()).resolves.toBe(true)
    expect(event.prompt).toHaveBeenCalledOnce()
    expect(useInstallPromptStore.getState()).toMatchObject({ installed: true, deferredPrompt: null })
  })

  it('treats cancelling the browser dialog as "Not now"', async () => {
    useInstallPromptStore.setState({ deferredPrompt: fakePrompt('dismissed') as never })
    await expect(useInstallPromptStore.getState().promptInstall()).resolves.toBe(false)
    expect(useInstallPromptStore.getState().installed).toBe(false)
    expect(useInstallPromptStore.getState().dismissedAt).toEqual(expect.any(Number))
  })

  it('does nothing without a captured event', async () => {
    await expect(useInstallPromptStore.getState().promptInstall()).resolves.toBe(false)
  })

  it('persists device facts, never the event, and ignores broken stored values', async () => {
    useInstallPromptStore.setState({ deferredPrompt: fakePrompt('accepted') as never })
    useInstallPromptStore.getState().dismiss(123)
    const stored = JSON.parse(localStorage.getItem(INSTALL_PROMPT_KEY) ?? '{}')
    expect(stored.state).toEqual({ dismissedAt: 123, installed: false })

    localStorage.setItem(INSTALL_PROMPT_KEY, JSON.stringify({ state: { dismissedAt: 'x', installed: 'yes' }, version: 1 }))
    await useInstallPromptStore.persist.rehydrate()
    expect(useInstallPromptStore.getState()).toMatchObject({ dismissedAt: null, installed: false })
  })

  it('still loads what a device stored before P40.2 dropped the finished-workout flag', async () => {
    localStorage.setItem(INSTALL_PROMPT_KEY, JSON.stringify({ state: { hasFinishedWorkout: true, dismissedAt: 456, installed: false }, version: 1 }))
    await useInstallPromptStore.persist.rehydrate()
    expect(useInstallPromptStore.getState()).toMatchObject({ dismissedAt: 456, installed: false })
    expect(useInstallPromptStore.getState()).not.toHaveProperty('hasFinishedWorkout')
  })
})
