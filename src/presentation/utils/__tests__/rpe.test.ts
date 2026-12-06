import { describe, it, expect } from 'vitest'
import { RPE_OPTIONS, rpeBadgeColor } from '../rpe'

describe('rpeBadgeColor', () => {
  it('returns the picker color for every offered value', () => {
    for (const option of RPE_OPTIONS) {
      expect(rpeBadgeColor(option.value)).toBe(option.badgeColor)
    }
  })

  it('gives each offered value a distinct color', () => {
    const colors = RPE_OPTIONS.map((o) => o.badgeColor)
    expect(new Set(colors).size).toBe(colors.length)
  })

  it('uses the nearest option at or below a value the picker does not offer', () => {
    expect(rpeBadgeColor(6.5)).toContain('text-blue-400')
    expect(rpeBadgeColor(9.75)).toContain('text-red-300')
  })

  it('clamps values outside the 6–10 scale', () => {
    expect(rpeBadgeColor(4)).toContain('text-blue-400')
    expect(rpeBadgeColor(11)).toContain('text-red-400')
  })
})
