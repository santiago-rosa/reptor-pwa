import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { safeLocalStorage } from './safeLocalStorage'

/** Chromium's install event (not in lib.dom). */
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/**
 * Install prompt state (P22.1). Per device, like display prefs (ADR 24/25): whether this browser
 * finished a workout, when "Not now" was tapped and whether the app was installed are facts about
 * the device, so they survive sign-out and are not in resetUserStores(). The deferred Chromium
 * event is in memory only.
 */
export interface InstallPromptState {
  deferredPrompt: BeforeInstallPromptEvent | null
  hasFinishedWorkout: boolean
  dismissedAt: number | null
  installed: boolean
  markWorkoutFinished: () => void
  dismiss: (now?: number) => void
  /** Shows Chromium's native dialog; resolves to whether the user accepted. */
  promptInstall: () => Promise<boolean>
}

export const INSTALL_PROMPT_KEY = 'reptor:install-prompt'

export const useInstallPromptStore = create<InstallPromptState>()(
  persist(
    (set, get) => ({
      deferredPrompt: null,
      hasFinishedWorkout: false,
      dismissedAt: null,
      installed: false,
      markWorkoutFinished: () => {
        if (!get().hasFinishedWorkout) set({ hasFinishedWorkout: true })
      },
      dismiss: (now = Date.now()) => set({ dismissedAt: now }),
      promptInstall: async () => {
        const event = get().deferredPrompt
        if (!event) return false
        // The event can only be used once
        set({ deferredPrompt: null })
        await event.prompt()
        const { outcome } = await event.userChoice
        if (outcome === 'accepted') set({ installed: true })
        else set({ dismissedAt: Date.now() })
        return outcome === 'accepted'
      },
    }),
    {
      name: INSTALL_PROMPT_KEY,
      version: 1,
      storage: createJSONStorage(() => safeLocalStorage),
      partialize: (s) => ({ hasFinishedWorkout: s.hasFinishedWorkout, dismissedAt: s.dismissedAt, installed: s.installed }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<Record<'hasFinishedWorkout' | 'dismissedAt' | 'installed', unknown>>
        return {
          ...current,
          hasFinishedWorkout: p.hasFinishedWorkout === true,
          dismissedAt: typeof p.dismissedAt === 'number' ? p.dismissedAt : null,
          installed: p.installed === true,
        }
      },
    }
  )
)

let listening = false

/**
 * Catch `beforeinstallprompt` as early as possible (it can fire before React mounts), so the
 * banner can offer one-tap install later. Called once from main.tsx.
 */
export function listenForInstallPrompt(target: Window = window) {
  if (listening) return
  listening = true
  target.addEventListener('beforeinstallprompt', (e) => {
    // Stop the browser's own mini-infobar; we show ours at a better moment
    e.preventDefault()
    // Chromium only fires this when the app is NOT installed, so an earlier install was removed
    useInstallPromptStore.setState({ deferredPrompt: e as BeforeInstallPromptEvent, installed: false })
  })
  target.addEventListener('appinstalled', () => {
    useInstallPromptStore.setState({ installed: true, deferredPrompt: null })
  })
}
