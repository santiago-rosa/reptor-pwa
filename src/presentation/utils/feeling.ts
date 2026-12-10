import { normalizeFeeling, type SessionFeeling } from '@/domain/entities/WorkoutSession'
import { DICTIONARIES } from '../i18n/dictionaries'
import type { Language } from '../i18n/languages'

/** The five faces of "How did you feel?" (P24.4), worst to best */
export interface FeelingOption {
  value: SessionFeeling
  emoji: string
  label: string
}

const EMOJIS: Record<SessionFeeling, string> = { 1: '😫', 2: '🙁', 3: '😐', 4: '🙂', 5: '😄' }

/** The faces labelled in the given language (P25.2) */
export function feelingOptions(language: Language = 'en'): readonly FeelingOption[] {
  const labels = DICTIONARIES[language].feelings
  return ([1, 2, 3, 4, 5] as const).map((value) => ({ value, emoji: EMOJIS[value], label: labels[value] }))
}

export const FEELING_OPTIONS: readonly FeelingOption[] = feelingOptions('en')

/** The face for a stored rating, or null when not rated */
export function feelingOption(feeling: unknown, language: Language = 'en'): FeelingOption | null {
  const value = normalizeFeeling(feeling)
  return value ? feelingOptions(language)[value - 1]! : null
}
