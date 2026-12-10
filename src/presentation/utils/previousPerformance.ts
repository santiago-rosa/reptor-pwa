import { formatDuration, isTimedSet, type SessionSet } from '@/domain/entities/WorkoutSession'
import { previousExerciseSets } from '@/domain/entities/PreviousPerformance'

/** The completed sets of the last finished session with the exercise, by set number (now in the domain, P27.4) */
export const getPreviousExerciseSets = previousExerciseSets

/**
 * Formats a previous SessionSet into a concise muted hint string,
 * e.g. "80kg × 6 @ RPE 7", "80kg × 6", or for a timed set "45 s" / "10kg · 45 s" (P27.3).
 */
export function formatPreviousSetHint(prevSet?: SessionSet): string | null {
  if (!prevSet) return null
  const base = isTimedSet(prevSet)
    ? `${prevSet.weightKg > 0 ? `${prevSet.weightKg}kg · ` : ''}${formatDuration(prevSet.durationSeconds ?? 0)}`
    : `${prevSet.weightKg}kg × ${prevSet.reps}`
  if (prevSet.rpe != null) {
    return `${base} @ RPE ${prevSet.rpe}`
  }
  return base
}
