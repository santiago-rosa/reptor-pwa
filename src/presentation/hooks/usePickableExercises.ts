import { useMemo } from 'react'
import type { Exercise } from '@/domain/entities/Exercise'
import { useAuthStore } from '../stores/authStore'
import { useExerciseStore } from '../stores/exerciseStore'
import { pickableExercises, type PickScope } from '../utils/pickableExercises'

/** The exercises a builder or import for `scope` may use (P23.2, ADR 30). Pass a stable scope. */
export function usePickableExercises(scope: PickScope): Exercise[] {
  const exercises = useExerciseStore((s) => s.exercises)
  const userId = useAuthStore((s) => s.user?.id ?? null)
  return useMemo(() => pickableExercises(exercises, userId, scope), [exercises, userId, scope])
}
