import type { CSSProperties } from 'react'

/** Workout text size (P21.7), chosen per device. */
export type TextSize = 'normal' | 'large' | 'xlarge'

export const TEXT_SIZES: { id: TextSize; label: string; scale: number }[] = [
  { id: 'normal', label: 'Normal', scale: 1 },
  { id: 'large', label: 'Large', scale: 1.15 },
  { id: 'xlarge', label: 'Extra large', scale: 1.3 },
]

export const isTextSize = (value: unknown): value is TextSize => TEXT_SIZES.some((s) => s.id === value)

/**
 * Sets the `--ts` multiplier read by the `ts-*` font classes (index.css). Only text scales, not
 * the layout, so set-row columns keep their width at every size.
 */
export function textScaleStyle(size: TextSize): CSSProperties {
  const scale = TEXT_SIZES.find((s) => s.id === size)?.scale ?? 1
  return { '--ts': String(scale) } as CSSProperties
}
