import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { exerciseDemoUrl } from '../exerciseDemo'
import { DEMO_BY_EXERCISE, DEMO_VERSION } from '../exerciseDemoMap'

const HIGH_BAR_SQUAT = '00000000-0000-4000-8000-000000000304'

describe('exerciseDemoUrl (P26.2)', () => {
  it('points a catalog exercise with a demo at its versioned, immutable file', () => {
    expect(exerciseDemoUrl(HIGH_BAR_SQUAT)).toBe(`https://media.reptor.app/demos/${DEMO_VERSION}/back-squat.webp`)
  })

  it('returns null for exercises without a demo, including custom ones', () => {
    expect(exerciseDemoUrl('00000000-0000-4000-8000-999999999999')).toBeNull()
    expect(exerciseDemoUrl('2c0ffee0-1234-4abc-8def-000000000000')).toBeNull()
    expect(exerciseDemoUrl('')).toBeNull()
  })

  it('only maps ids that exist in the exercise catalog', () => {
    const seed = readFileSync('supabase/seed.sql', 'utf8')
    const catalogIds = new Set([...seed.matchAll(/\('([0-9a-f-]{36})', '/g)].map((m) => m[1]))
    const unknown = Object.keys(DEMO_BY_EXERCISE).filter((id) => !catalogIds.has(id))
    expect(Object.keys(DEMO_BY_EXERCISE).length).toBeGreaterThan(0)
    expect(unknown).toEqual([])
  })

  it('uses demo names that are safe in a URL', () => {
    for (const demo of Object.values(DEMO_BY_EXERCISE)) expect(demo).toMatch(/^[a-z0-9-]+$/)
  })
})
