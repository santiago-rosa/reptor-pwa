import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useAppUpdateStore } from '../stores/appUpdateStore'
import { useWorkoutSessionStore } from '../stores/workoutSessionStore'
import { useRoutineDraftStore } from '../stores/routineDraftStore'

/**
 * Applies a waiting update on the next screen change (2026-12-17): leaving a screen already drops
 * what was on it, so nothing typed is lost. Never in the middle of a workout, nor while a routine
 * is being built (its draft lives only in memory and the exercise picker is a screen change of its
 * own): the bar stays.
 */
const busy = (): boolean => {
  if (useWorkoutSessionStore.getState().activeSession) return true
  const draft = useRoutineDraftStore.getState()
  return draft.name.trim() !== '' || draft.exercises.length > 0
}

export function useApplyUpdateOnNavigation() {
  const { pathname } = useLocation()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const { ready, apply } = useAppUpdateStore.getState()
    if (ready && apply && !busy()) apply()
  }, [pathname])
}
