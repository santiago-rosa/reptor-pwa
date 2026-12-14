import { describe, it, expect } from 'vitest'
import { hasLoggedSets, removeExerciseFrom, replaceExerciseIn } from '../SessionExerciseEdits'
import { supersetLabels } from '../Superset'
import type { SessionExercise } from '../WorkoutSession'

const ex = (exerciseId: string, orderIndex: number, over: Partial<SessionExercise> = {}): SessionExercise => ({
  id: `se-${exerciseId}`,
  sessionId: 's1',
  exerciseId,
  exerciseName: exerciseId.toUpperCase(),
  orderIndex,
  sets: [
    { id: `${exerciseId}-1`, sessionExerciseId: `se-${exerciseId}`, setNumber: 1, weightKg: 60, reps: 8, isCompleted: false },
    { id: `${exerciseId}-2`, sessionExerciseId: `se-${exerciseId}`, setNumber: 2, weightKg: 60, reps: 8, isCompleted: false },
  ],
  ...over,
})

let n = 0
const newId = () => `new-${++n}`

describe('removing an exercise mid-workout (P29.1)', () => {
  it('drops it and renumbers the order', () => {
    const out = removeExerciseFrom([ex('a', 0), ex('b', 1), ex('c', 2)], 'b')
    expect(out.map((e) => [e.exerciseId, e.orderIndex])).toEqual([['a', 0], ['c', 1]])
  })

  it('dissolves a superset left with one member, and keeps a larger one', () => {
    const pair = [ex('a', 0, { supersetGroup: 1 }), ex('b', 1, { supersetGroup: 1 }), ex('c', 2)]
    expect(removeExerciseFrom(pair, 'a').map((e) => e.supersetGroup)).toEqual([null, null])
    const trio = [ex('a', 0, { supersetGroup: 1 }), ex('b', 1, { supersetGroup: 1 }), ex('c', 2, { supersetGroup: 1 })]
    expect(supersetLabels(removeExerciseFrom(trio, 'b'))).toEqual(['A1', 'A2'])
  })

  it('merges nothing across the gap it leaves', () => {
    const two = [ex('a', 0, { supersetGroup: 1 }), ex('b', 1, { supersetGroup: 1 }), ex('x', 2), ex('c', 3, { supersetGroup: 2 }), ex('d', 4, { supersetGroup: 2 })]
    expect(supersetLabels(removeExerciseFrom(two, 'x'))).toEqual(['A1', 'A2', 'B1', 'B2'])
  })

  it('returns the same list when the exercise is not there', () => {
    const list = [ex('a', 0)]
    expect(removeExerciseFrom(list, 'zzz')).toBe(list)
  })
})

describe('replacing an exercise mid-workout (P29.1)', () => {
  it('swaps it in place, keeping its position, superset and targets', () => {
    const list = [
      ex('a', 0, { supersetGroup: 1 }),
      ex('b', 1, { supersetGroup: 1, repTargetMin: 8, repTargetMax: 12, routineNotes: 'Elbows in', athleteNotes: 'Seat 4' }),
      ex('c', 2),
    ]
    const out = replaceExerciseIn(list, 'b', { id: 'z', name: 'Zottman Curl', nameEs: 'Curl Zottman' }, newId)
    expect(out.map((e) => e.exerciseId)).toEqual(['a', 'z', 'c'])
    const z = out[1]!
    expect(z).toMatchObject({ exerciseName: 'Zottman Curl', exerciseNameEs: 'Curl Zottman', orderIndex: 1, supersetGroup: 1, repTargetMin: 8, repTargetMax: 12 })
    expect(z.routineNotes).toBeUndefined()
    expect(z.athleteNotes).toBeUndefined()
    expect(supersetLabels(out)).toEqual(['A1', 'A2', null])
    expect(out[0]).toBe(list[0])
  })

  it('starts its sets over as suggestions with fresh ids, so last time\'s numbers fill them', () => {
    const logged = ex('b', 0)
    logged.sets[0]!.isCompleted = true
    logged.sets[0]!.rpe = 9
    const [z] = replaceExerciseIn([logged], 'b', { id: 'z', name: 'Z' }, newId)
    expect(z!.sets).toHaveLength(2)
    expect(z!.id).not.toBe('se-b')
    for (const s of z!.sets) {
      expect(s).toMatchObject({ sessionExerciseId: z!.id, weightKg: 0, reps: 8, isCompleted: false, prefilled: true })
      expect(s.rpe).toBeUndefined()
      expect(s.id).toMatch(/^new-/)
    }
  })

  it('keeps a timed slot timed', () => {
    const plank = ex('plank', 0, { targetSeconds: 45 })
    plank.sets = plank.sets.map((s) => ({ ...s, reps: 0, durationSeconds: 45 }))
    const [side] = replaceExerciseIn([plank], 'plank', { id: 'side', name: 'Side Plank' }, newId)
    expect(side!.targetSeconds).toBe(45)
    expect(side!.sets.every((s) => s.durationSeconds === 45)).toBe(true)
  })

  it('does nothing when the replacement is already in the workout, or is the same exercise', () => {
    const list = [ex('a', 0), ex('b', 1)]
    expect(replaceExerciseIn(list, 'a', { id: 'b', name: 'B' }, newId)).toBe(list)
    expect(replaceExerciseIn(list, 'a', { id: 'a', name: 'A' }, newId)).toBe(list)
    expect(replaceExerciseIn(list, 'zzz', { id: 'q', name: 'Q' }, newId)).toBe(list)
  })

  it('knows when sets are logged', () => {
    const e = ex('a', 0)
    expect(hasLoggedSets(e)).toBe(false)
    e.sets[1]!.isCompleted = true
    expect(hasLoggedSets(e)).toBe(true)
  })
})
