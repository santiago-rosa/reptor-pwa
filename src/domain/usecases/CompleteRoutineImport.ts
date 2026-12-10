import type { Issue } from '@/domain/errors'
import {
  EQUIPMENT_OPTIONS,
  EXERCISE_NAME_MAX_LENGTH,
  MUSCLE_GROUP_OPTIONS,
  type Exercise,
} from '../entities/Exercise'
import type { CreateRoutineInput } from '../repositories/IRoutineRepository'
import type { CreateExerciseInput } from './CreateExercise'
import {
  toCreateRoutineInput,
  type ImportCustomExercise,
  type ParsedImportExercise,
  type ParsedImportRoutine,
} from './ParseWorkoutImportJson'

/**
 * Resolving an AI import's exercises (P27.2). A fuzzy match or an exercise the list doesn't have
 * becomes a review item. The user maps it to a listed exercise, creates it as their own custom
 * exercise, or skips it. Items are keyed by the requested name, so one decision covers every use.
 */

export type ExerciseDecision =
  | { action: 'map'; exerciseId: string; exerciseName: string }
  | { action: 'create'; name: string; muscleGroup: string; equipment: string }
  | { action: 'skip' }

export type ImportDecisions = Record<string, ExerciseDecision | null>

export interface ImportReviewItem {
  key: string
  requestedName: string
  /** How many exercises in the import this decision covers */
  uses: number
  /** The listed exercise a fuzzy match picked; null when nothing matched (unresolved) */
  fuzzyMatch: { id: string; name: string } | null
  suggestions: Exercise[]
  custom: ImportCustomExercise | null
}

/** A fuzzy match or an unresolved exercise: the ones the user reviews */
export function needsReview(ex: Pick<ParsedImportExercise, 'matchKind'>): boolean {
  return ex.matchKind === null || ex.matchKind === 'fuzzy_name'
}

/** One item per requested exercise that needs a look: fuzzy matches and unresolved names, in import order */
export function importReviewItems(routines: ParsedImportRoutine[]): ImportReviewItem[] {
  const items = new Map<string, ImportReviewItem>()
  for (const routine of routines) {
    for (const ex of routine.exercises) {
      if (!needsReview(ex)) continue
      const existing = items.get(ex.reviewKey)
      if (existing) {
        existing.uses++
        continue
      }
      items.set(ex.reviewKey, {
        key: ex.reviewKey,
        requestedName: ex.requestedName ?? ex.exerciseName,
        uses: 1,
        fuzzyMatch: ex.matchKind === 'fuzzy_name' && ex.exerciseId ? { id: ex.exerciseId, name: ex.exerciseName } : null,
        suggestions: ex.suggestions,
        custom: ex.custom,
      })
    }
  }
  return [...items.values()]
}

/** The name a created exercise gets: the coach's own, tidied and cut to the length the database allows */
export function customExerciseName(requestedName: string): string {
  return requestedName.trim().replace(/\s+/g, ' ').slice(0, EXERCISE_NAME_MAX_LENGTH).trim()
}

/**
 * Where a review item starts: a fuzzy match stays mapped, and an AI `custom` hint means "create"
 * with its slugs (a bad slug is left for the user to pick). Otherwise the user must choose.
 */
export function defaultDecision(item: ImportReviewItem, canCreate: boolean): ExerciseDecision | null {
  if (item.fuzzyMatch) return { action: 'map', exerciseId: item.fuzzyMatch.id, exerciseName: item.fuzzyMatch.name }
  if (item.custom && canCreate) {
    return {
      action: 'create',
      name: customExerciseName(item.requestedName),
      muscleGroup: item.custom.muscleGroup ?? '',
      equipment: item.custom.equipment ?? '',
    }
  }
  return null
}

export function initialDecisions(items: ImportReviewItem[], canCreate: boolean): ImportDecisions {
  return Object.fromEntries(items.map((item) => [item.key, defaultDecision(item, canCreate)]))
}

/** Whether a decision can be carried out: a create needs a name, a muscle group and equipment */
export function isDecisionReady(decision: ExerciseDecision | null | undefined): boolean {
  if (!decision) return false
  if (decision.action === 'skip') return true
  if (decision.action === 'map') return decision.exerciseId !== ''
  const name = customExerciseName(decision.name)
  return (
    name.length > 0 &&
    decision.name.trim().length <= EXERCISE_NAME_MAX_LENGTH &&
    MUSCLE_GROUP_OPTIONS.some((g) => g.value === decision.muscleGroup) &&
    EQUIPMENT_OPTIONS.some((e) => e.value === decision.equipment)
  )
}

/** Why the import can't be saved yet, coded for translation (P25.2); empty when it can */
export function importBlockerIssues(routines: ParsedImportRoutine[], decisions: ImportDecisions): Issue[] {
  const items = importReviewItems(routines)
  const blockers: Issue[] = []
  const open = items.filter((item) => !isDecisionReady(decisions[item.key]))
  if (open.length === 1) {
    const name = open[0]!.requestedName
    blockers.push({ code: 'importChooseOne', params: { name }, message: `Choose what to do with "${name}".` })
  } else if (open.length > 1) {
    blockers.push({ code: 'importChooseMany', params: { count: open.length }, message: `Choose what to do with ${open.length} exercises.` })
  }
  for (const routine of routines) {
    const left = routine.exercises.filter((ex) => !needsReview(ex) || decisions[ex.reviewKey]?.action !== 'skip')
    if (left.length === 0) {
      blockers.push({
        code: 'importRoutineEmpty',
        params: { name: routine.name },
        message: `"${routine.name}" has no exercises left. Keep at least one.`,
      })
    }
  }
  return blockers
}

/** Why the import can't be saved yet; empty when it can */
export function importBlockers(routines: ParsedImportRoutine[], decisions: ImportDecisions): string[] {
  return importBlockerIssues(routines, decisions).map((issue) => issue.message)
}

function sameName(a: string, b: string | undefined): boolean {
  return !!b && customExerciseName(a).toLowerCase() === b.trim().toLowerCase()
}

/**
 * Saves an import's exercises and returns its routines ready to save. Exercises to create are
 * created first, once per name, through the injected CreateExercise (owned by the signed-in user,
 * ADR 29). A name that's already in `pickable` reuses that exercise instead, which also makes a
 * retry after a failed routine save reuse what the first try created.
 */
export class CompleteRoutineImport {
  private readonly createExercise: (input: CreateExerciseInput) => Promise<Exercise>

  constructor(createExercise: (input: CreateExerciseInput) => Promise<Exercise>) {
    this.createExercise = createExercise
  }

  async execute(
    routines: ParsedImportRoutine[],
    decisions: ImportDecisions,
    pickable: Exercise[],
  ): Promise<CreateRoutineInput[]> {
    const blockers = importBlockers(routines, decisions)
    if (blockers.length > 0) throw new Error(blockers.join(' '))

    const resolved = new Map<string, { id: string; name: string } | 'skip'>()
    const createdByName = new Map<string, Exercise>()
    for (const item of importReviewItems(routines)) {
      const decision = decisions[item.key]!
      if (decision.action === 'skip') {
        resolved.set(item.key, 'skip')
      } else if (decision.action === 'map') {
        resolved.set(item.key, { id: decision.exerciseId, name: decision.exerciseName })
      } else {
        const name = customExerciseName(decision.name)
        const nameKey = name.toLowerCase()
        const existing =
          createdByName.get(nameKey) ??
          pickable.find((ex) => ex.createdBy && sameName(name, ex.name)) ??
          pickable.find((ex) => sameName(name, ex.name) || sameName(name, ex.nameEs) || sameName(name, ex.nameEn))
        const exercise =
          existing ?? (await this.createExercise({ name, muscleGroup: decision.muscleGroup, equipment: decision.equipment }))
        createdByName.set(nameKey, exercise)
        resolved.set(item.key, { id: exercise.id, name: exercise.name })
      }
    }

    return routines.map((routine) =>
      toCreateRoutineInput({
        ...routine,
        exercises: routine.exercises.flatMap((ex) => {
          const target = needsReview(ex) ? resolved.get(ex.reviewKey) : undefined
          if (target === 'skip') return []
          return target ? [{ ...ex, exerciseId: target.id, exerciseName: target.name }] : [ex]
        }),
      }),
    )
  }
}
