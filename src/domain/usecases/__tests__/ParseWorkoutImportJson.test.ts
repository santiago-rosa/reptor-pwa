import { describe, it, expect } from 'vitest'
import { ParseWorkoutImportJson, toCreateRoutineInput } from '../ParseWorkoutImportJson'
import type { Exercise } from '../../entities/Exercise'
import { normalizeSupersetGroups, supersetLabels } from '../../entities/Superset'
import {
  RANITA_KICKBACK,
  REFERENCE_PLAN_EXERCISES,
  REFERENCE_PLAN_V2_JSON,
} from './fixtures/referencePlan'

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
      reviewKey: 'name:barbell back squats',
    })
    // A fuzzy match is reviewed in the import (P27.2), not reported as a warning
    expect(result.warnings).toEqual([])
    expect(result.routines[0]?.exercises[1]?.suggestions[0]?.name).toBe('Barbell Back Squat')
  })

  it('returns actionable errors for invalid JSON and bad rep ranges', () => {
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
    expect(result.errors).toHaveLength(1)
    expect(result.errors[0]).toContain('cannot be less than "repsMin"')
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

describe('ParseWorkoutImportJson notes (P27.1)', () => {
  const parser = new ParseWorkoutImportJson()
  const benchId = '00000000-0000-4000-8000-000000000001'

  it("carries an exercise's and a routine's notes, trimmed, and leaves them null when missing or blank", () => {
    const json = JSON.stringify({
      name: 'Push',
      notes: '  Calentar 10 min  ',
      exercises: [
        { exerciseId: benchId, sets: 3, repsMin: 8, notes: ' 5–10 kg por lado, +2,5 kg por serie ' },
        { exerciseId: benchId, sets: 3, repsMin: 8, notes: '   ' },
        { exerciseId: benchId, sets: 3, repsMin: 8 },
      ],
    })
    const result = parser.execute(json, catalog)
    expect(result.errors).toEqual([])
    expect(result.routines[0]?.notes).toBe('Calentar 10 min')
    expect(result.routines[0]?.exercises.map((e) => e.notes)).toEqual(['5–10 kg por lado, +2,5 kg por serie', null, null])
  })

  it('rejects notes that are not text or too long, instead of cutting a cue short', () => {
    const json = JSON.stringify({
      name: 'Push',
      notes: 'x'.repeat(2001),
      exercises: [
        { exerciseId: benchId, sets: 3, repsMin: 8, notes: 42 },
        { exerciseId: benchId, sets: 3, repsMin: 8, notes: 'y'.repeat(2000) },
      ],
    })
    const result = parser.execute(json, catalog)
    expect(result.routines).toEqual([])
    expect(result.errors).toEqual([
      'Push: "notes" can be at most 2000 characters (it has 2001).',
      'Push → Exercise #1: "notes" must be text.',
    ])
  })

  it('maps a parsed routine to the routine to save, notes and supersets included', () => {
    const json = JSON.stringify({
      name: 'Push',
      notes: 'Día 1',
      exercises: [
        { exerciseId: benchId, sets: 3, repsMin: 8, repsMax: 10, superset: 'A', notes: 'Pausa abajo' },
        { exerciseName: 'Incline Dumbbell Press', sets: 3, repsMin: 12, superset: 'A' },
      ],
    })
    const routine = parser.execute(json, catalog).routines[0]!
    expect(toCreateRoutineInput(routine)).toEqual({
      name: 'Push',
      notes: 'Día 1',
      exercises: [
        { exerciseId: benchId, orderIndex: 0, sets: 3, repsMin: 8, repsMax: 10, targetSeconds: null, supersetGroup: 1, notes: 'Pausa abajo' },
        { exerciseId: '00000000-0000-4000-8000-000000000003', orderIndex: 1, sets: 3, repsMin: 12, repsMax: null, targetSeconds: null, supersetGroup: 1, notes: null },
      ],
    })
  })
})

describe('the reference plan (Epic 27 golden fixture)', () => {
  const parser = new ParseWorkoutImportJson()
  const referenceCatalog: Exercise[] = [
    ...REFERENCE_PLAN_EXERCISES.map((ex, i) => ({ ...ex, id: `ref-${i}`, muscleGroups: [...ex.muscleGroups] })),
  ]
  const ranita: Exercise = { id: 'coach-ranita', name: RANITA_KICKBACK, muscleGroups: ['glutes'], equipment: 'machine', createdBy: 'coach-1' }

  it('imports its v2 JSON with 4 circuits of 3 rounds each and every load cue in notes', () => {
    // Once its "ranita" kickback exists as the coach's custom exercise (P27.2 creates it at import)
    const result = parser.execute(JSON.stringify(REFERENCE_PLAN_V2_JSON), [...referenceCatalog, ranita])
    expect(result.errors).toEqual([])
    expect(result.warnings).toEqual([])
    const routine = result.routines[0]!
    expect(routine.name).toBe('Piernas fino: femorales y glúteos [Miércoles]')
    expect(routine.exercises).toHaveLength(10)
    expect(routine.exercises.every((e) => e.matchKind === 'exact_name' && e.sets === 3)).toBe(true)

    // Saved the way CreateRoutine saves it: 4 supersets, A to D
    const saved = normalizeSupersetGroups(toCreateRoutineInput(routine).exercises)
    expect(saved.map((e) => e.supersetGroup)).toEqual([1, 1, 1, 1, 2, 2, 3, 3, 4, 4])
    expect(supersetLabels(saved)).toEqual(['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'C1', 'C2', 'D1', 'D2'])
    expect(routine.exercises.find((e) => e.exerciseId === 'coach-ranita')?.notes).toBe('50–80 kg. 10 por lado.')

    // Nothing from the plan is lost: every load, plate, side and alternative cue is in a note
    const notes = routine.exercises.map((e) => e.notes ?? '').join(' | ')
    for (const cue of [
      'Libre o en multi', 'pies sumo', '5–10 kg por lado', '2,5–5 kg por serie',
      'Codo cruzado con rodilla alternada', 'Barra corta, 10 kg por lado', 'polea baja',
      '3–5 lingotes', '12 por pierna', '50–80 kg', 'Sillón o camilla', '5–8 lingotes', '10–13 kg',
    ]) {
      expect(notes).toContain(cue)
    }
    // The abs are 30 s each (P27.3); their reps are the placeholder older apps read
    expect(routine.exercises.map((e) => e.targetSeconds)).toEqual([null, 30, 30, 30, null, null, null, null, null, null])
    expect(routine.exercises.map((e) => e.repsMin)).toEqual([12, 1, 1, 1, 12, 12, 10, 12, 10, 15])
  })
})

describe('unknown exercises and the "custom" hint (P27.2)', () => {
  const parser = new ParseWorkoutImportJson()
  const parse = (exercises: unknown[]) => parser.execute(JSON.stringify({ name: 'Día', exercises }), catalog)

  it('keeps an unknown exercise as unresolved instead of failing the import', () => {
    const result = parse([
      { exerciseName: 'Patada en  máquina ranita', sets: 3, repsMin: 10 },
      { exerciseName: 'Completely Unknown Unicorn Lift', sets: 3, repsMin: 8 },
    ])
    expect(result.errors).toEqual([])
    expect(result.routines[0]?.exercises[0]).toMatchObject({
      exerciseId: null,
      exerciseName: 'Patada en  máquina ranita',
      matchKind: null,
      reviewKey: 'name:patada en máquina ranita',
      custom: null,
    })
  })

  it('reads a valid "custom" hint and turns off fuzzy matching for it, keeping the close names as suggestions', () => {
    const result = parse([{ exerciseName: 'Barbell Back Squats', sets: 3, repsMin: 6, custom: { muscleGroup: 'Glutes', equipment: 'machine' } }])
    expect(result.routines[0]?.exercises[0]).toMatchObject({
      exerciseId: null,
      matchKind: null,
      custom: { muscleGroup: 'glutes', equipment: 'machine', problems: [] },
    })
    expect(result.routines[0]?.exercises[0]?.suggestions.map((e) => e.name)).toContain('Barbell Back Squat')
  })

  it('flags bad slugs in "custom" without failing, and an exact name still wins over the hint', () => {
    const result = parse([
      { exerciseName: 'Ranita', sets: 3, repsMin: 10, custom: { muscleGroup: 'legs', equipment: 'frog machine' } },
      { exerciseName: 'Ranita 2', sets: 3, repsMin: 10, custom: 'machine' },
      { exerciseName: 'Barbell Bench Press', sets: 3, repsMin: 10, custom: { muscleGroup: 'chest', equipment: 'barbell' } },
    ])
    expect(result.errors).toEqual([])
    const [bad, notObject, exact] = result.routines[0]!.exercises
    expect(bad?.custom).toMatchObject({
      muscleGroup: null,
      equipment: null,
      problems: ['unknown muscle group "legs"', 'unknown equipment "frog machine"'],
    })
    // The same problems, coded for translation (P25.2)
    expect(bad?.custom?.problemIssues?.map((i) => [i.code, i.params.value])).toEqual([
      ['unknownMuscleGroup', 'legs'],
      ['unknownEquipment', 'frog machine'],
    ])
    expect(notObject?.custom?.problems).toEqual(['"custom" should be { muscleGroup, equipment }'])
    expect(exact).toMatchObject({ exerciseId: '00000000-0000-4000-8000-000000000001', matchKind: 'exact_name' })
  })

  it('still fails an unknown exerciseId with no name, since there is nothing to create', () => {
    const result = parse([{ exerciseId: 'nope', sets: 3, repsMin: 8 }])
    expect(result.errors).toEqual(['Día → Exercise #1: Unknown exerciseId "nope". Give the exercise\'s name too.'])
    expect(result.issues).toEqual([
      { code: 'unknownExerciseId', params: { routine: 'Día', exercise: 1, id: 'nope' }, message: result.errors[0] },
    ])
  })

  it('matches names whatever their accents or spacing', () => {
    const result = parse([{ exerciseName: 'press  inclinado con mancuérnas', sets: 3, repsMin: 8 }])
    expect(result.routines[0]?.exercises[0]).toMatchObject({ exerciseId: '00000000-0000-4000-8000-000000000003', matchKind: 'fuzzy_name' })
  })
})

describe('timed exercises in an import (P27.3)', () => {
  const parser = new ParseWorkoutImportJson()
  const benchId = '00000000-0000-4000-8000-000000000001'
  const parse = (ex: Record<string, unknown>) =>
    parser.execute(JSON.stringify({ name: 'Core', exercises: [{ exerciseId: benchId, sets: 3, ...ex }] }), catalog)

  it('takes "durationSeconds" instead of reps, with the placeholder rep target', () => {
    const result = parse({ durationSeconds: 45 })
    expect(result.errors).toEqual([])
    expect(result.routines[0]?.exercises[0]).toMatchObject({ targetSeconds: 45, repsMin: 1, repsMax: null })
  })

  it('lets seconds win over reps sent alongside them', () => {
    expect(parse({ durationSeconds: 30, repsMin: 12, repsMax: 15 }).routines[0]?.exercises[0]).toMatchObject({ targetSeconds: 30, repsMin: 1, repsMax: null })
  })

  it('refuses seconds that are not a whole number from 1 to a day, and still needs reps without them', () => {
    for (const bad of [0, 2.5, 86401, '30']) {
      expect(parse({ durationSeconds: bad }).errors[0]).toMatch(/"durationSeconds" must be a whole number of seconds/)
    }
    expect(parse({}).errors[0]).toMatch(/"repsMin" must be an integer >= 1 \(or give "durationSeconds"/)
    expect(parse({ repsMin: 8 }).routines[0]?.exercises[0]?.targetSeconds).toBeNull()
  })
})
