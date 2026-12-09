import { describe, it, expect } from 'vitest'
import { ParseWorkoutImportJson } from '../ParseWorkoutImportJson'
import type { Exercise } from '../../entities/Exercise'

const catalog: Exercise[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Barbell Bench Press',
    nameEn: 'Barbell Bench Press',
    nameEs: 'Press de banca con barra',
    muscleGroups: ['chest'],
    equipment: 'barbell',
    category: 'strength',
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    name: 'Barbell Back Squat',
    nameEn: 'Barbell Back Squat',
    nameEs: 'Sentadilla trasera con barra',
    muscleGroups: ['quadriceps'],
    equipment: 'barbell',
    category: 'strength',
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    name: 'Incline Dumbbell Press',
    nameEn: 'Incline Dumbbell Press',
    nameEs: 'Press inclinado con mancuernas',
    muscleGroups: ['chest'],
    equipment: 'dumbbell',
    category: 'hypertrophy',
  },
]

describe('ParseWorkoutImportJson', () => {
  const parser = new ParseWorkoutImportJson()

  it('parses a valid single routine matched by exact exerciseId', () => {
    const json = JSON.stringify({
      name: 'Upper Push',
      exercises: [
        {
          exerciseId: '00000000-0000-4000-8000-000000000001',
          sets: 4,
          repsMin: 8,
          repsMax: 12,
        },
        {
          exerciseId: '00000000-0000-4000-8000-000000000003',
          sets: 3,
          repsMin: 10,
          repsMax: null,
        },
      ],
    })

    const result = parser.execute(json, catalog)
    expect(result.errors).toEqual([])
    expect(result.warnings).toEqual([])
    expect(result.routines).toHaveLength(1)
    expect(result.routines[0]?.name).toBe('Upper Push')
    expect(result.routines[0]?.exercises[0]).toMatchObject({
      exerciseId: '00000000-0000-4000-8000-000000000001',
      exerciseName: 'Barbell Bench Press',
      matchKind: 'exact_id',
      sets: 4,
      repsMin: 8,
      repsMax: 12,
    })
    expect(result.routines[0]?.exercises[1]?.repsMax).toBeNull()
  })

  it('parses multiple routines and strips markdown code fences', () => {
    const wrapped = [
      '```json',
      JSON.stringify({
        routines: [
          {
            name: 'Day A',
            exercises: [
              {
                exerciseId: '00000000-0000-4000-8000-000000000001',
                sets: 3,
                repsMin: 8,
                repsMax: 8,
              },
            ],
          },
          {
            name: 'Day B',
            exercises: [
              {
                exerciseId: '00000000-0000-4000-8000-000000000002',
                sets: 5,
                repsMin: 5,
              },
            ],
          },
        ],
      }),
      '```',
    ].join('\n')

    const result = parser.execute(wrapped, catalog)
    expect(result.errors).toEqual([])
    expect(result.routines).toHaveLength(2)
    // repsMax === repsMin normalizes to null for clean single-target display
    expect(result.routines[0]?.exercises[0]?.repsMax).toBeNull()
  })

  it('falls back to exact name (including Spanish nameEs) and fuzzy name matching', () => {
    const json = JSON.stringify({
      name: 'Mixed Match',
      exercises: [
        {
          exerciseName: 'Press de banca con barra',
          sets: 3,
          repsMin: 8,
        },
        {
          exerciseName: 'Barbell Back Squats',
          sets: 3,
          repsMin: 6,
        },
      ],
    })

    const result = parser.execute(json, catalog)
    expect(result.errors).toEqual([])
    expect(result.routines[0]?.exercises[0]).toMatchObject({
      exerciseId: '00000000-0000-4000-8000-000000000001',
      matchKind: 'exact_name',
    })
    expect(result.routines[0]?.exercises[1]).toMatchObject({
      exerciseId: '00000000-0000-4000-8000-000000000002',
      matchKind: 'fuzzy_name',
    })
    expect(result.warnings).toHaveLength(1)
  })

  it('returns actionable errors for invalid JSON, bad rep ranges, and unknown exercises', () => {
    expect(parser.execute('{ bad json', catalog).errors[0]).toContain('Invalid JSON syntax')

    const invalidFields = JSON.stringify({
      name: 'Broken Routine',
      exercises: [
        {
          exerciseName: 'Completely Unknown Unicorn Lift',
          sets: 3,
          repsMin: 8,
        },
        {
          exerciseId: '00000000-0000-4000-8000-000000000001',
          sets: 3,
          repsMin: 12,
          repsMax: 8,
        },
      ],
    })

    const result = parser.execute(invalidFields, catalog)
    expect(result.routines).toEqual([])
    expect(result.errors).toHaveLength(2)
    expect(result.errors[0]).toContain('Unknown exercise')
    expect(result.errors[1]).toContain('cannot be less than "repsMin"')
  })

  describe('custom exercises (P23.2)', () => {
    const custom: Exercise = {
      id: '00000000-0000-4000-8000-0000000000c1',
      name: 'Landmine Press',
      muscleGroups: ['shoulders'],
      equipment: 'barbell',
      category: 'strength',
      createdBy: 'coach-1',
      archivedAt: null,
    }
    const routineWith = (exerciseName: string) =>
      JSON.stringify({ name: 'Day', exercises: [{ exerciseName, sets: 3, repsMin: 8 }] })

    it('matches a custom exercise by its exact name', () => {
      const result = parser.execute(routineWith('landmine press'), [...catalog, custom])
      expect(result.routines[0]?.exercises[0]).toMatchObject({ exerciseId: custom.id, matchKind: 'exact_name' })
    })

    it('prefers the custom exercise over a catalog exercise with the same name', () => {
      const namesake = { ...custom, id: 'catalog-landmine', createdBy: null }
      const result = parser.execute(routineWith('Landmine Press'), [namesake, ...catalog, custom])
      expect(result.routines[0]?.exercises[0]).toMatchObject({ exerciseId: custom.id, matchKind: 'exact_name' })
    })
  })
})

describe('ParseWorkoutImportJson supersets (P24.2b)', () => {
  const parser = new ParseWorkoutImportJson()
  const ex = (n: number, superset?: unknown) => ({
    exerciseId: `00000000-0000-4000-8000-00000000000${n}`,
    sets: 3,
    repsMin: 8,
    ...(superset !== undefined ? { superset } : {}),
  })

  it('groups adjacent exercises with the same "superset" label (letters, numbers, any case)', () => {
    const result = parser.execute(
      JSON.stringify({ name: 'Upper', exercises: [ex(1, 'A'), ex(2, 'a'), ex(3), ex(1, 1), ex(2, '1')] }),
      catalog
    )
    expect(result.errors).toEqual([])
    expect(result.routines[0]!.exercises.map((e) => e.supersetGroup)).toEqual([1, 1, null, 2, 2])
  })

  it('treats the same label after a gap as a new group and leaves exercises without one standalone', () => {
    const result = parser.execute(JSON.stringify({ name: 'X', exercises: [ex(1, 'A'), ex(2), ex(3, 'A'), ex(1, null), ex(2, '')] }), catalog)
    expect(result.routines[0]!.exercises.map((e) => e.supersetGroup)).toEqual([1, null, 2, null, null])
  })

  it('rejects a superset value that is not a label', () => {
    const result = parser.execute(JSON.stringify({ name: 'X', exercises: [ex(1, { group: 'A' }), ex(2, true), ex(3, '  ')] }), catalog)
    expect(result.errors).toHaveLength(3)
    expect(result.errors[0]).toMatch(/"superset" must be a label/)
  })
})
