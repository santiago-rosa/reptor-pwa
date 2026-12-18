import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useAppUpdateStore } from '../stores/appUpdateStore'
import { useWorkoutSessionStore } from '../stores/workoutSessionStore'

/**
 * Applies a waiting update on the next screen change (2026-12-17): leaving a screen already drops
 * what was on it, so nothing typed is lost. Never in the middle of a workout: the bar stays.
 */
export function useApplyUpdateOnNavigation() {
  const { pathname } = useLocation()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const { ready, apply } = useAppUpdateStore.getState()
    if (ready && apply && !useWorkoutSessionStore.getState().activeSession) apply()
  }, [pathname])
}
