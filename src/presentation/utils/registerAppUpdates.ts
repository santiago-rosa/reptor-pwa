import { useAppUpdateStore } from '../stores/appUpdateStore'

/** How long after launch an update is applied at once: the user hasn't started anything yet */
export const FRESH_START_MS = 10_000
/** How often an open app asks for a new version (also on every return to the foreground) */
export const CHECK_EVERY_MS = 30 * 60_000

type Register = (options: {
  immediate?: boolean
  onNeedRefresh?: () => void
  onRegisteredSW?: (url: string, registration: ServiceWorkerRegistration | undefined) => void
}) => (reloadPage?: boolean) => Promise<void>

/**
 * Keeps the installed app current (2026-12-17). The browser alone only looks for a new version
 * when the app fully starts, and an iPhone app resumed from the background never does. So: ask
 * on every return to the foreground and every 30 minutes; when a new version is waiting, apply it
 * right away within the first seconds after launch, else let the app apply it at a safe moment
 * (the update bar, or the next screen change: see useApplyUpdateOnNavigation).
 */
export function registerAppUpdates(register: Register, now: () => number = Date.now): void {
  const startedAt = now()
  const updateSW = register({
    immediate: true,
    onNeedRefresh() {
      const apply = () => void updateSW(true)
      if (now() - startedAt < FRESH_START_MS) apply()
      else useAppUpdateStore.getState().setReady(apply)
    },
    onRegisteredSW(_url, registration) {
      if (!registration) return
      const check = () => {
        if (navigator.onLine) registration.update().catch(() => {})
      }
      setInterval(check, CHECK_EVERY_MS)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check()
      })
    },
  })
}
