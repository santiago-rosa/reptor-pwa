import { useEffect } from 'react'
import { useAuthStore } from '../stores/authStore'
import { useRoutineStore } from '../stores/routineStore'
import { usePlanStore } from '../stores/planStore'
import { useWorkoutHistoryStore } from '../stores/workoutHistoryStore'
import { FOCUS_REFRESH_AFTER_MS } from '../stores/freshness'

/**
 * Keeps the athlete's cached lists current without refetching on every screen (P22.2): when the
 * app comes back to the foreground or regains a connection, every list this device has loaded
 * before and that is older than FOCUS_REFRESH_AFTER_MS refreshes quietly. That's how a plan a
 * coach just assigned shows up. Lists never opened here are left to their pages.
 */
export function useBackgroundRefresh() {
  useEffect(() => {
    const refresh = () => {
      if (!useAuthStore.getState().user) return
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return
      for (const store of [useRoutineStore, usePlanStore, useWorkoutHistoryStore]) {
        const state = store.getState()
        if (state.lastFetchedAt != null) void state.revalidate(FOCUS_REFRESH_AFTER_MS)
      }
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh()
    }

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('online', refresh)
    }
  }, [])
}
