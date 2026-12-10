import { normalizeFeeling, type SessionFeeling } from '@/domain/entities/WorkoutSession'

/** The five faces of "How did you feel?" (P24.4), worst to best */
export const FEELING_OPTIONS: readonly { value: SessionFeeling; emoji: string; label: string }[] = [
  { value: 1, emoji: '😫', label: 'Awful' },
  { value: 2, emoji: '🙁', label: 'Bad' },
  { value: 3, emoji: '😐', label: 'Okay' },
  { value: 4, emoji: '🙂', label: 'Good' },
  { value: 5, emoji: '😄', label: 'Great' },
]

/** The face for a stored rating, or null when not rated */
export function feelingOption(feeling: unknown) {
  const value = normalizeFeeling(feeling)
  return value ? FEELING_OPTIONS[value - 1]! : null
}
