import type { CSSProperties } from 'react'
import { DICTIONARIES } from '../i18n/dictionaries'
import type { Language } from '../i18n/languages'

/** Workout text size (P21.7), chosen per device. */
export type TextSize = 'normal' | 'large' | 'xlarge'

const SCALES: { id: TextSize; scale: number }[] = [
  { id: 'normal', scale: 1 },
  { id: 'large', scale: 1.15 },
  { id: 'xlarge', scale: 1.3 },
]

/** The sizes labelled in the given language (P25.2) */
export const textSizes = (language: Language = 'en'): { id: TextSize; label: string; scale: number }[] =>
  SCALES.map((s) => ({ ...s, label: DICTIONARIES[language].textSizes[s.id] }))

export const TEXT_SIZES = textSizes('en')

export const isTextSize = (value: unknown): value is TextSize => TEXT_SIZES.some((s) => s.id === value)

/**
 * Sets the `--ts` multiplier read by the `ts-*` font classes (index.css). Only text scales, not
 * the layout, so set-row columns keep their width at every size.
 */
export function textScaleStyle(size: TextSize): CSSProperties {
  const scale = TEXT_SIZES.find((s) => s.id === size)?.scale ?? 1
  return { '--ts': String(scale) } as CSSProperties
}
