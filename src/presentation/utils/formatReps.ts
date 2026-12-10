import { formatDuration } from '@/domain/entities/WorkoutSession'
import { DICTIONARIES } from '../i18n/dictionaries'
import type { Language } from '../i18n/languages'

/**
 * Formats rep targets cleanly:
 *  - single: formatReps(8)        → "8 reps"
 *  - range:  formatReps(8, 10)    → "8–10 reps"
 *  - same:   formatReps(8, 8)     → "8 reps"  (collapsed)
 */
export function formatReps(repsMin: number, repsMax?: number | null, language: Language = 'en'): string {
  return DICTIONARIES[language].units.reps(repsMin, repsMax)
}

/**
 * Returns true if the exercise has a true rep range (min ≠ max and max is set).
 */
export function isRepRange(repsMin: number, repsMax?: number | null): boolean {
  return repsMax != null && repsMax !== repsMin
}

/** A routine exercise's target: "30 s" when it's timed (P27.3), otherwise its reps */
export function formatTarget(
  repsMin: number,
  repsMax?: number | null,
  targetSeconds?: number | null,
  language: Language = 'en'
): string {
  return targetSeconds != null ? formatDuration(targetSeconds) : formatReps(repsMin, repsMax, language)
}
