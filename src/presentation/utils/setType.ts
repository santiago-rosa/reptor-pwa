import type { SetType } from '@/domain/entities/WorkoutSession'
import { DICTIONARIES } from '../i18n/dictionaries'
import type { Language } from '../i18n/languages'

export interface SetTypeOption {
  value: SetType
  label: string
  /** Shown in place of the set number (empty for normal sets) */
  short: string
  description: string
  /** Tailwind text/background/border classes */
  badgeColor: string
}

const BADGE_COLORS: Record<SetType, string> = {
  normal: 'text-tertiary bg-raised border-line-strong',
  warmup: 'text-amber-300 bg-amber-500/15 border-amber-500/30',
  failure: 'text-red-300 bg-red-500/15 border-red-500/30',
  drop: 'text-purple-300 bg-purple-500/15 border-purple-500/30',
}

const ORDER: readonly SetType[] = ['normal', 'warmup', 'failure', 'drop']

/** Set type choices in picker order (P24.1), labelled in the given language (P25.2). */
export function setTypeOptions(language: Language = 'en'): readonly SetTypeOption[] {
  const text = DICTIONARIES[language].setTypes
  return ORDER.map((value) => {
    const t = text[value] as { label: string; short?: string; description: string }
    return { value, label: t.label, short: t.short ?? '', description: t.description, badgeColor: BADGE_COLORS[value] }
  })
}

/** English options, for code and tests that predate translation */
export const SET_TYPE_OPTIONS: readonly SetTypeOption[] = setTypeOptions('en')

export function setTypeOption(type: SetType, language: Language = 'en'): SetTypeOption {
  const options = setTypeOptions(language)
  return options.find((o) => o.value === type) ?? options[0]!
}
