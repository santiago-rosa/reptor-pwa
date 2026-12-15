import { describe, it, expect } from 'vitest'
import { SUPERSET_TONES, supersetIndex, supersetTone } from '../supersetTone'

describe('superset colors (P29.3)', () => {
  it('numbers letters A, B… Z, AA, ignoring the set number of a label', () => {
    expect(['A', 'B', 'Z', 'AA', 'AB'].map(supersetIndex)).toEqual([0, 1, 25, 26, 27])
    expect(supersetIndex('B2')).toBe(1)
    expect(supersetIndex('a')).toBe(0)
  })

  it('gives each of the first five supersets its own color, the same for a letter and its members', () => {
    const tones = ['A', 'B', 'C', 'D', 'E'].map((l) => supersetTone(l).badge)
    expect(new Set(tones).size).toBe(5)
    expect(supersetTone('C1')).toEqual(supersetTone('C'))
    expect(supersetTone('C3').index).toBe(2)
  })

  it('cycles after five', () => {
    expect(supersetTone('F').index).toBe(0)
    expect(supersetTone('AA').index).toBe(26 % SUPERSET_TONES.length)
  })

  it('never uses colors the app already gives another meaning', () => {
    const taken = /purple|blue-|sky-|red-|amber-|emerald-/
    for (const tone of SUPERSET_TONES) {
      for (const classes of Object.values(tone)) expect(classes).not.toMatch(taken)
    }
  })
})
