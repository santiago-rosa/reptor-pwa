import { useEffect } from 'react'
import { useAuthStore } from '../stores/authStore'
import { useOfflineQueueStore } from '../stores/offlineQueueStore'

/**
 * Automatically flushes queued offline workouts on app startup (when hydrated,
 * online, and authenticated) and whenever the browser regains connectivity.
 */
export function useOfflineSync() {
  const user = useAuthStore((s) => s.user)
  const queueHydrated = useOfflineQueueStore((s) => s._hasHydrated)
  const syncPending = useOfflineQueueStore((s) => s.syncPending)

  // Startup sync once queue is hydrated from IndexedDB and user is authenticated
  useEffect(() => {
    if (!queueHydrated || !user) return
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return
    if (useOfflineQueueStore.getState().pendingSessions.length === 0) return
    void syncPending()
  }, [queueHydrated, user, syncPending])

  // Sync automatically when connectivity returns
  useEffect(() => {
    const handleOnline = () => {
      if (!useAuthStore.getState().user) return
      void useOfflineQueueStore.getState().syncPending()
    }

    window.addEventListener('online', handleOnline)
    return () => window.removeEventListener('online', handleOnline)
  }, [])
}
