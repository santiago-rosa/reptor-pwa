import { describe, it, expect, vi } from 'vitest'
import {
  CompleteRoutineImport,
  defaultDecision,
  importBlockers,
  importReviewItems,
  initialDecisions,
  isDecisionReady,
  type ImportDecisions,
} from '../CompleteRoutineImport'
import { ParseWorkoutImportJson } from '../ParseWorkoutImportJson'
import type { Exercise } from '../../entities/Exercise'
import { normalizeSupersetGroups } from '../../entities/Superset'
import { RANITA_KICKBACK, REFERENCE_PLAN_EXERCISES, REFERENCE_PLAN_V2_JSON } from './fixtures/referencePlan'

const catalog: Exercise[] = [
  { id: 'bench', name: 'Barbell Bench Press', nameEs: 'Press de banca con barra', muscleGroups: ['chest'], equipment: 'barbell' },
  { id: 'squat', name: 'Barbell Back Squat', muscleGroups: ['quadriceps'], equipment: 'barbell' },
]
const parser = new ParseWorkoutImportJson()
const parse = (json: unknown, list: Exercise[] = catalog) => parser.execute(JSON.stringify(json), list).routines

const created = (id: string, name: string): Exercise => ({ id, name, muscleGroups: ['glutes'], equipment: 'machine', createdBy: 'coach' })

describe('import review items (P27.2)', () => {
  const routines = parse({
    routines: [
      {
        name: 'A',
        exercises: [
          { exerciseName: 'Barbell Bench Press', sets: 3, repsMin: 8 },
          { exerciseName: 'Ranita', sets: 3, repsMin: 10, custom: { muscleGroup: 'glutes', equipment: 'machine' } },
          { exerciseName: 'Barbell Back Squats', sets: 3, repsMin: 5 },
        ],
      },
      { name: 'B', exercises: [{ exerciseName: '  ranita ', sets: 2, repsMin: 10 }, { exerciseName: 'Mystery lift', sets: 2, repsMin: 5 }] },
    ],
  })

  it('lists fuzzy matches and unresolved names once each, with how many exercises a decision covers', () => {
    const items = importReviewItems(routines)
    expect(items.map((i) => [i.requestedName, i.uses, i.fuzzyMatch?.name ?? null])).toEqual([
      ['Ranita', 2, null],
      ['Barbell Back Squats', 1, 'Barbell Back Squat'],
      ['Mystery lift', 1, null],
    ])
  })

  it('starts a fuzzy match mapped, a "custom" hint as create, and anything else undecided', () => {
    const [ranita, fuzzy, mystery] = importReviewItems(routines)
    expect(defaultDecision(ranita!, true)).toEqual({ action: 'create', name: 'Ranita', muscleGroup: 'glutes', equipment: 'machine' })
    expect(defaultDecision(ranita!, false)).toBeNull()
    expect(defaultDecision(fuzzy!, true)).toEqual({ action: 'map', exerciseId: 'squat', exerciseName: 'Barbell Back Squat' })
    expect(defaultDecision(mystery!, true)).toBeNull()
  })

  it('leaves a bad slug blank for the user to pick', () => {
    const [item] = importReviewItems(parse({ name: 'X', exercises: [{ exerciseName: 'Ranita', sets: 1, repsMin: 1, custom: { muscleGroup: 'legs', equipment: 'machine' } }] }))
    const decision = defaultDecision(item!, true)
    expect(decision).toEqual({ action: 'create', name: 'Ranita', muscleGroup: '', equipment: 'machine' })
    expect(isDecisionReady(decision)).toBe(false)
  })

  it('blocks saving until every item is decided, and while a routine would be left empty', () => {
    const decisions = initialDecisions(importReviewItems(routines), true)
    expect(importBlockers(routines, decisions)).toEqual(['Choose what to do with "Mystery lift".'])

    const allSkipped: ImportDecisions = { ...decisions, 'name:ranita': { action: 'skip' }, 'name:mystery lift': { action: 'skip' } }
    expect(importBlockers(routines, allSkipped)).toEqual(['"B" has no exercises left. Keep at least one.'])

    expect(importBlockers(routines, { ...decisions, 'name:mystery lift': { action: 'map', exerciseId: 'bench', exerciseName: 'Barbell Bench Press' } })).toEqual([])
  })

  it('checks a create has a name within the limit, a muscle group and equipment', () => {
    const create = { action: 'create' as const, name: 'Ranita', muscleGroup: 'glutes', equipment: 'machine' }
    expect(isDecisionReady(create)).toBe(true)
    expect(isDecisionReady({ ...create, name: '   ' })).toBe(false)
    expect(isDecisionReady({ ...create, name: 'x'.repeat(101) })).toBe(false)
    expect(isDecisionReady({ ...create, equipment: 'frog' })).toBe(false)
    expect(isDecisionReady({ action: 'map', exerciseId: '', exerciseName: '' })).toBe(false)
    expect(isDecisionReady({ action: 'skip' })).toBe(true)
    expect(isDecisionReady(null)).toBe(false)
  })
})

describe('CompleteRoutineImport (P27.2)', () => {
  it('creates each new exercise once, then returns the routines with its id, mapped and skipped ones applied', async () => {
    const routines = parse({
      routines: [
        {
          name: 'A',
          exercises: [
            { exerciseName: 'Ranita', sets: 3, repsMin: 10, superset: 1, notes: '50–80 kg' },
            { exerciseName: 'Mystery lift', sets: 3, repsMin: 5, superset: 1 },
            { exerciseName: 'Barbell Bench Press', sets: 3, repsMin: 8, superset: 1 },
          ],
        },
        { name: 'B', exercises: [{ exerciseName: 'ranita', sets: 2, repsMin: 12 }, { exerciseName: 'Barbell Back Squats', sets: 2, repsMin: 5 }] },
      ],
    })
    const createExercise = vi.fn().mockResolvedValue(created('new-ranita', 'Ranita'))
    const decisions: ImportDecisions = {
      'name:ranita': { action: 'create', name: '  Ranita ', muscleGroup: 'glutes', equipment: 'machine' },
      'name:mystery lift': { action: 'skip' },
      'name:barbell back squats': { action: 'map', exerciseId: 'bench', exerciseName: 'Barbell Bench Press' },
    }

    const inputs = await new CompleteRoutineImport(createExercise).execute(routines, decisions, catalog)

    expect(createExercise).toHaveBeenCalledTimes(1)
    expect(createExercise).toHaveBeenCalledWith({ name: 'Ranita', muscleGroup: 'glutes', equipment: 'machine' })
    expect(inputs[0]?.exercises).toEqual([
      { exerciseId: 'new-ranita', orderIndex: 0, sets: 3, repsMin: 10, repsMax: null, targetSeconds: null, supersetGroup: 1, notes: '50–80 kg' },
      { exerciseId: 'bench', orderIndex: 1, sets: 3, repsMin: 8, repsMax: null, targetSeconds: null, supersetGroup: 1, notes: null },
    ])
    expect(inputs[1]?.exercises.map((e) => e.exerciseId)).toEqual(['new-ranita', 'bench'])
  })

  it('reuses an exercise that already has the name instead of creating a duplicate (a retry, a stale list)', async () => {
    const routines = parse({ name: 'A', exercises: [{ exerciseName: 'Ranita', sets: 3, repsMin: 10, custom: { muscleGroup: 'glutes', equipment: 'machine' } }] })
    const createExercise = vi.fn()
    const decisions = { 'name:ranita': { action: 'create' as const, name: 'Press de banca con barra', muscleGroup: 'chest', equipment: 'barbell' } }

    const inputs = await new CompleteRoutineImport(createExercise).execute(routines, decisions, catalog)
    expect(createExercise).not.toHaveBeenCalled()
    expect(inputs[0]?.exercises[0]?.exerciseId).toBe('bench')
  })

  it('refuses to save anything while a decision is missing', async () => {
    const routines = parse({ name: 'A', exercises: [{ exerciseName: 'Mystery lift', sets: 3, repsMin: 5 }] })
    const createExercise = vi.fn()
    await expect(new CompleteRoutineImport(createExercise).execute(routines, {}, catalog)).rejects.toThrow('Choose what to do with "Mystery lift".')
    expect(createExercise).not.toHaveBeenCalled()
  })

  it('imports the reference plan by creating its "ranita" kickback from the AI\'s hint (Epic 27 golden fixture)', async () => {
    const referenceCatalog: Exercise[] = REFERENCE_PLAN_EXERCISES.map((ex, i) => ({ ...ex, id: `ref-${i}`, muscleGroups: [...ex.muscleGroups] }))
    const routines = parse(REFERENCE_PLAN_V2_JSON, referenceCatalog)
    const items = importReviewItems(routines)
    expect(items.map((i) => i.requestedName)).toEqual([RANITA_KICKBACK])

    const decisions = initialDecisions(items, true)
    expect(importBlockers(routines, decisions)).toEqual([])
    const createExercise = vi.fn().mockResolvedValue(created('coach-ranita', RANITA_KICKBACK))
    const [input] = await new CompleteRoutineImport(createExercise).execute(routines, decisions, referenceCatalog)

    expect(createExercise).toHaveBeenCalledWith({ name: RANITA_KICKBACK, muscleGroup: 'glutes', equipment: 'machine' })
    expect(input?.exercises).toHaveLength(10)
    expect(input?.exercises[6]).toMatchObject({ exerciseId: 'coach-ranita', notes: '50–80 kg. 10 por lado.' })
    expect(normalizeSupersetGroups(input!.exercises).map((e) => e.supersetGroup)).toEqual([1, 1, 1, 1, 2, 2, 3, 3, 4, 4])
  })
})
