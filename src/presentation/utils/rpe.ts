import { DICTIONARIES } from '../i18n/dictionaries'
import type { Language } from '../i18n/languages'

interface RpeLevel {
  value: number
  label: string
  /** Tailwind text/background/border classes for this effort level. */
  badgeColor: string
}

const RPE_LEVELS: RpeLevel[] = [
  {
    value: 10,
    label: '10',
    badgeColor: 'text-red-400 bg-red-500/15 border-red-500/30',
  },
  {
    value: 9.5,
    label: '9.5',
    badgeColor: 'text-red-300 bg-red-500/10 border-red-500/20',
  },
  {
    value: 9,
    label: '9',
    badgeColor: 'text-orange-400 bg-orange-500/15 border-orange-500/30',
  },
  {
    value: 8.5,
    label: '8.5',
    badgeColor: 'text-orange-300 bg-orange-500/10 border-orange-500/20',
  },
  {
    value: 8,
    label: '8',
    badgeColor: 'text-warning-vivid bg-amber-500/15 border-amber-500/30',
  },
  {
    value: 7.5,
    label: '7.5',
    badgeColor: 'text-yellow-300 bg-yellow-500/10 border-yellow-500/20',
  },
  {
    value: 7,
    label: '7',
    badgeColor: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
  },
  {
    value: 6,
    label: '6',
    badgeColor: 'text-blue-400 bg-blue-500/15 border-blue-500/30',
  },
]

export interface RpeOption extends RpeLevel {
  description: string
}

/** RPE choices offered by the picker, hardest first, described in the given language (P25.2). */
export function rpeOptions(language: Language = 'en'): RpeOption[] {
  const text = DICTIONARIES[language].rpe
  return RPE_LEVELS.map((level) => ({ ...level, description: text[level.value] ?? '' }))
}

/** English options, for code and tests that predate translation */
export const RPE_OPTIONS: RpeOption[] = rpeOptions('en')

/**
 * The picker's color classes for an RPE value. Values the picker doesn't offer
 * (e.g. 6.5 or 5 from an import) take the color of the nearest option at or
 * below them; anything under 6 uses the lightest color.
 */
export function rpeBadgeColor(rpe: number): string {
  const option = RPE_OPTIONS.find((o) => o.value <= rpe) ?? RPE_OPTIONS.at(-1)
  return option?.badgeColor ?? ''
}
