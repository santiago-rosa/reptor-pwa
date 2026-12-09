import { describe, it, expect } from 'vitest'
import { isWorkingSet, setTypeOf, workingVolume, type SessionSet, type SetType } from '../WorkoutSession'

const set = (weightKg: number, reps: number, setType?: SetType, isCompleted = true): SessionSet => ({
  setNumber: 1,
  weightKg,
  reps,
  isCompleted,
  ...(setType ? { setType } : {}),
})

describe('set types (P24.1)', () => {
  it('treats a missing or unknown type as normal (sessions from before P24.1)', () => {
    expect(setTypeOf({})).toBe('normal')
    expect(setTypeOf({ setType: 'cooldown' as SetType })).toBe('normal')
    expect(setTypeOf({ setType: 'drop' })).toBe('drop')
  })

  it('a working set is completed and not a warm-up', () => {
    expect(isWorkingSet(set(100, 5))).toBe(true)
    expect(isWorkingSet(set(100, 5, 'failure'))).toBe(true)
    expect(isWorkingSet(set(100, 5, 'drop'))).toBe(true)
    expect(isWorkingSet(set(60, 10, 'warmup'))).toBe(false)
    expect(isWorkingSet(set(100, 5, 'normal', false))).toBe(false)
  })

  it('volume leaves warm-ups and skipped sets out', () => {
    expect(workingVolume([set(60, 10, 'warmup'), set(100, 5), set(100, 4, 'failure'), set(70, 8, 'drop'), set(200, 1, 'normal', false)]))
      .toBe(100 * 5 + 100 * 4 + 70 * 8)
    expect(workingVolume([])).toBe(0)
  })
})
