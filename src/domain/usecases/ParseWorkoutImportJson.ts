import { EQUIPMENT_OPTIONS, MUSCLE_GROUP_OPTIONS, type Exercise } from '../entities/Exercise'
import { DURATION_SECONDS_MAX, ROUTINE_NOTES_MAX, TIMED_PLACEHOLDER_REPS } from '../entities/Routine'
import type { CreateRoutineInput } from '../repositories/IRoutineRepository'
import { AppError, type AppErrorParams, type Issue } from '@/domain/errors'

export type ExerciseMatchKind = 'exact_id' | 'exact_name' | 'fuzzy_name'

/**
 * The AI's hint for an exercise that isn't in the list (P27.2): create it as a custom exercise
 * with these slugs. A missing or invalid slug is null, and `problems` says what was wrong.
 */
export interface ImportCustomExercise {
  muscleGroup: string | null
  equipment: string | null
  problems: string[]
  /** The same problems, coded for translation (P25.2) */
  problemIssues?: Issue[]
}

export interface ParsedImportExercise {
  /** null while unresolved: no listed exercise matched exactly or closely enough (P27.2) */
  exerciseId: string | null
  /** The matched exercise's name, or the requested name while unresolved */
  exerciseName: string
  requestedName?: string
  requestedId?: string
  /** null while unresolved */
  matchKind: ExerciseMatchKind | null
  /** Groups the same requested exercise across the import, so one decision covers every use */
  reviewKey: string
  /** Closest listed exercises, best first (for a fuzzy match or an unresolved exercise) */
  suggestions: Exercise[]
  custom: ImportCustomExercise | null
  sets: number
  repsMin: number
  repsMax: number | null
  /** Timed exercise (P27.3): seconds per set from "durationSeconds"; repsMin is then a placeholder */
  targetSeconds: number | null
  /**
   * Superset (P24.2b): adjacent exercises given the same optional "superset" label (e.g. "A" or 1)
   * share a group number. CreateRoutine normalizes it (a lone label is standalone).
   */
  supersetGroup: number | null
  /** The coach's cue for this exercise (P27.1): load, progression, per side, alternatives */
  notes: string | null
}

export interface ParsedImportRoutine {
  name: string
  /** A note for the whole routine (P27.1) */
  notes: string | null
  exercises: ParsedImportExercise[]
}

export interface WorkoutImportParseResult {
  routines: ParsedImportRoutine[]
  errors: string[]
  warnings: string[]
  /** `errors` and `warnings`, coded for translation (P25.2); same order */
  issues?: Issue[]
  warningIssues?: Issue[]
}

/** Where an import problem is: the routine (name, or its number when unnamed) and the exercise */
type Where = { routine?: string; routineNumber?: number; exercise?: number }
type Report = (code: string, params: AppErrorParams, message: string) => void

const single = (code: string, message: string, params: AppErrorParams = {}): WorkoutImportParseResult => ({
  routines: [],
  errors: [message],
  warnings: [],
  issues: [{ code, params, message }],
  warningIssues: [],
})

function stripMarkdownCodeFence(raw: string): string {
  const trimmed = raw.trim()
  const fenceMatch = trimmed.match(/^```(?:json)?\s*\n?([\s\S]*?)\n?```$/i)
  return fenceMatch?.[1] ? fenceMatch[1].trim() : trimmed
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length
  const n = b.length
  if (m === 0) return n
  if (n === 0) return m

  const prev = Array.from({ length: n + 1 }, (_, j) => j)
  const curr = new Array<number>(n + 1).fill(0)

  for (let i = 1; i <= m; i++) {
    curr[0] = i
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      curr[j] = Math.min(
        (prev[j] ?? 0) + 1,
        (curr[j - 1] ?? 0) + 1,
        (prev[j - 1] ?? 0) + cost,
      )
    }
    for (let j = 0; j <= n; j++) {
      prev[j] = curr[j] ?? 0
    }
  }

  return prev[n] ?? 0
}

function computeSimilarity(queryNorm: string, candidateNorm: string): number {
  if (!queryNorm || !candidateNorm) return 0
  if (queryNorm === candidateNorm) return 1

  const maxLen = Math.max(queryNorm.length, candidateNorm.length)
  const levScore = 1 - levenshteinDistance(queryNorm, candidateNorm) / maxLen

  const queryTokens = new Set(queryNorm.split(' ').filter(Boolean))
  const candTokens = new Set(candidateNorm.split(' ').filter(Boolean))
  let intersection = 0
  for (const token of queryTokens) {
    if (candTokens.has(token)) intersection++
  }
  const union = new Set([...queryTokens, ...candTokens]).size
  const tokenScore = union > 0 ? intersection / union : 0

  const containmentBonus =
    candidateNorm.includes(queryNorm) || queryNorm.includes(candidateNorm) ? 0.15 : 0

  return Math.min(1, Math.max(levScore, tokenScore) + containmentBonus * 0.5)
}

const FUZZY_MATCH_MIN = 0.58
const SUGGESTION_MIN = 0.4
const SUGGESTION_COUNT = 3

interface ExerciseMatch {
  match: { exercise: Exercise; matchKind: ExerciseMatchKind } | null
  suggestions: Exercise[]
}

/**
 * Exact id, then exact name (English, Spanish or display), then fuzzy. `allowFuzzy` is off when
 * the AI sent `custom`, meaning it found nothing that fits: a close name must not override that.
 */
function matchExercise(
  requestedId: string | undefined,
  requestedName: string | undefined,
  catalog: Exercise[],
  allowFuzzy: boolean,
): ExerciseMatch {
  if (requestedId) {
    const byId = catalog.find((ex) => ex.id === requestedId)
    if (byId) {
      return { match: { exercise: byId, matchKind: 'exact_id' }, suggestions: [] }
    }
  }
  if (!requestedName) return { match: null, suggestions: [] }

  const targetLower = requestedName.trim().replace(/\s+/g, ' ').toLowerCase()
  const exactMatches = catalog.filter(
    (ex) =>
      ex.name.trim().toLowerCase() === targetLower ||
      ex.nameEn?.trim().toLowerCase() === targetLower ||
      ex.nameEs?.trim().toLowerCase() === targetLower,
  )
  // A custom exercise with the exact name was made on purpose, so it beats a catalog namesake (P23.2)
  const byExactName = exactMatches.find((ex) => ex.createdBy) ?? exactMatches[0]
  if (byExactName) {
    return { match: { exercise: byExactName, matchKind: 'exact_name' }, suggestions: [] }
  }

  const queryNorm = normalizeText(requestedName)
  if (!queryNorm) return { match: null, suggestions: [] }

  const scored: { exercise: Exercise; score: number }[] = []
  for (const ex of catalog) {
    let best = 0
    for (const candidate of [ex.name, ex.nameEn, ex.nameEs]) {
      if (candidate?.trim()) best = Math.max(best, computeSimilarity(queryNorm, normalizeText(candidate)))
    }
    if (best >= SUGGESTION_MIN) scored.push({ exercise: ex, score: best })
  }
  scored.sort((a, b) => b.score - a.score || a.exercise.name.localeCompare(b.exercise.name))
  const suggestions = scored.slice(0, SUGGESTION_COUNT).map((s) => s.exercise)
  const best = scored[0]
  if (allowFuzzy && best && best.score >= FUZZY_MATCH_MIN) {
    return { match: { exercise: best.exercise, matchKind: 'fuzzy_name' }, suggestions }
  }
  return { match: null, suggestions }
}

/** The optional "custom" hint: an object with muscleGroup and equipment slugs (bad ones flagged) */
function parseCustom(value: unknown): ImportCustomExercise | null {
  if (value === undefined || value === null) return null
  if (!isPlainObject(value)) {
    const message = '"custom" should be { muscleGroup, equipment }'
    return { muscleGroup: null, equipment: null, problems: [message], problemIssues: [{ code: 'customShape', params: {}, message }] }
  }
  const problems: string[] = []
  const problemIssues: Issue[] = []
  const slug = (field: 'muscleGroup' | 'equipment', options: readonly { value: string }[]) => {
    const raw = value[field]
    if (raw === undefined || raw === null || raw === '') return null
    const normalized = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
    if (options.some((o) => o.value === normalized)) return normalized
    const message = `unknown ${field === 'muscleGroup' ? 'muscle group' : 'equipment'} "${String(raw)}"`
    problems.push(message)
    problemIssues.push({ code: field === 'muscleGroup' ? 'unknownMuscleGroup' : 'unknownEquipment', params: { value: String(raw) }, message })
    return null
  }
  return {
    muscleGroup: slug('muscleGroup', MUSCLE_GROUP_OPTIONS),
    equipment: slug('equipment', EQUIPMENT_OPTIONS),
    problems,
    problemIssues,
  }
}

/** The review key for an exercise: its requested name, normalized, or its id */
export function importReviewKey(requestedName: string | undefined, requestedId: string | undefined): string {
  return requestedName ? `name:${requestedName.trim().replace(/\s+/g, ' ').toLowerCase()}` : `id:${requestedId ?? ''}`
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * An optional "notes" value: a string of at most ROUTINE_NOTES_MAX characters (blank = none).
 * Too long is an error rather than a silent cut, so a coach's instruction is never lost.
 */
function parseNotes(value: unknown, label: string, where: Where, report: Report): string | null | undefined {
  if (value === undefined || value === null) return null
  if (typeof value !== 'string') {
    report('notesNotText', where, `${label}: "notes" must be text.`)
    return undefined
  }
  const trimmed = value.trim()
  if (trimmed.length > ROUTINE_NOTES_MAX) {
    report(
      'notesTooLong',
      { ...where, max: ROUTINE_NOTES_MAX, length: trimmed.length },
      `${label}: "notes" can be at most ${ROUTINE_NOTES_MAX} characters (it has ${trimmed.length}).`
    )
    return undefined
  }
  return trimmed || null
}

/**
 * The routine to save for a parsed one whose exercises are all resolved (CompleteRoutineImport
 * resolves the rest first). The import modal and its integration flows share it.
 */
export function toCreateRoutineInput(routine: ParsedImportRoutine): CreateRoutineInput {
  return {
    name: routine.name,
    notes: routine.notes,
    exercises: routine.exercises.map((ex, index) => {
      if (!ex.exerciseId) throw new AppError('importChooseOne', `Choose what to do with "${ex.exerciseName}" first`, { name: ex.exerciseName })
      return {
        exerciseId: ex.exerciseId,
        orderIndex: index,
        sets: ex.sets,
        repsMin: ex.repsMin,
        repsMax: ex.repsMax,
        targetSeconds: ex.targetSeconds,
        supersetGroup: ex.supersetGroup,
        notes: ex.notes,
      }
    }),
  }
}

export class ParseWorkoutImportJson {
  execute(rawJson: string, catalog: Exercise[]): WorkoutImportParseResult {
    const errors: string[] = []
    const warnings: string[] = []
    const issues: Issue[] = []
    const warningIssues: Issue[] = []
    const routines: ParsedImportRoutine[] = []
    const fail: Report = (code, params, message) => {
      errors.push(message)
      issues.push({ code, params, message })
    }

    const cleaned = stripMarkdownCodeFence(rawJson)
    if (!cleaned) {
      return single('empty', 'Please paste JSON or upload a .json file.')
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(cleaned)
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'Syntax error'
      return single('invalidJson', `Invalid JSON syntax: ${detail}`, { detail })
    }

    if (!isPlainObject(parsed)) {
      return single('rootNotObject', 'Root JSON value must be an object ({ name, exercises } or { routines: [...] }).')
    }

    let rawRoutines: unknown[]
    if ('routines' in parsed) {
      if (!Array.isArray(parsed.routines) || parsed.routines.length === 0) {
        return single('routinesNotArray', '"routines" must be a non-empty array of routine objects.')
      }
      rawRoutines = parsed.routines
    } else {
      rawRoutines = [parsed]
    }

    rawRoutines.forEach((rawRoutine, routineIdx) => {
      const routineLabel = rawRoutines.length > 1 ? `Routine #${routineIdx + 1}` : 'Routine'
      // routineNumber 0: the only routine, unnamed ("Routine")
      const unnamed: Where = { routineNumber: rawRoutines.length > 1 ? routineIdx + 1 : 0 }

      if (!isPlainObject(rawRoutine)) {
        fail('routineNotObject', unnamed, `${routineLabel}: Must be an object with "name" and "exercises".`)
        return
      }

      const rawName = rawRoutine.name
      if (typeof rawName !== 'string' || rawName.trim().length === 0) {
        fail('routineNameMissing', unnamed, `${routineLabel}: "name" must be a non-empty string.`)
      }
      const routineName = typeof rawName === 'string' && rawName.trim() ? rawName.trim() : routineLabel
      const named = typeof rawName === 'string' && rawName.trim()
      const routineWhere: Where = named ? { routine: routineName } : unnamed
      const routineNotes = parseNotes(rawRoutine.notes, routineName, routineWhere, fail)

      const rawExercises = rawRoutine.exercises
      if (!Array.isArray(rawExercises) || rawExercises.length === 0) {
        fail('exercisesMissing', routineWhere, `${routineName}: "exercises" must be a non-empty array.`)
        return
      }

      const parsedExercises: ParsedImportExercise[] = []
      let previousSupersetLabel: string | null = null
      let supersetCounter = 0

      rawExercises.forEach((rawEx, exIdx) => {
        const exLabel = `${routineName} → Exercise #${exIdx + 1}`
        const at: Where = { ...routineWhere, exercise: exIdx + 1 }

        if (!isPlainObject(rawEx)) {
          fail('exerciseNotObject', at, `${exLabel}: Must be an object.`)
          return
        }

        const requestedId =
          typeof rawEx.exerciseId === 'string' && rawEx.exerciseId.trim()
            ? rawEx.exerciseId.trim()
            : undefined
        const requestedName =
          typeof rawEx.exerciseName === 'string' && rawEx.exerciseName.trim()
            ? rawEx.exerciseName.trim()
            : typeof rawEx.name === 'string' && rawEx.name.trim()
              ? rawEx.name.trim()
              : undefined

        if (!requestedId && !requestedName) {
          fail('exerciseIdentityMissing', at, `${exLabel}: Must provide "exerciseId" or "exerciseName".`)
          return
        }

        const sets = rawEx.sets
        if (typeof sets !== 'number' || !Number.isInteger(sets) || sets < 1) {
          fail('setsInvalid', at, `${exLabel}: "sets" must be an integer >= 1.`)
          return
        }

        // A timed exercise (P27.3) gives "durationSeconds" instead of reps
        const rawDuration = rawEx.durationSeconds
        let targetSeconds: number | null = null
        if (rawDuration !== undefined && rawDuration !== null) {
          if (typeof rawDuration !== 'number' || !Number.isInteger(rawDuration) || rawDuration < 1 || rawDuration > DURATION_SECONDS_MAX) {
            fail('durationInvalid', { ...at, max: DURATION_SECONDS_MAX }, `${exLabel}: "durationSeconds" must be a whole number of seconds from 1 to ${DURATION_SECONDS_MAX}.`)
            return
          }
          targetSeconds = rawDuration
        }

        const repsMin = targetSeconds !== null ? TIMED_PLACEHOLDER_REPS : rawEx.repsMin
        if (typeof repsMin !== 'number' || !Number.isInteger(repsMin) || repsMin < 1) {
          fail('repsMinInvalid', at, `${exLabel}: "repsMin" must be an integer >= 1 (or give "durationSeconds" for timed work).`)
          return
        }

        const rawRepsMax = targetSeconds !== null ? null : rawEx.repsMax
        let repsMax: number | null = null
        if (rawRepsMax !== undefined && rawRepsMax !== null) {
          if (typeof rawRepsMax !== 'number' || !Number.isInteger(rawRepsMax) || rawRepsMax < 1) {
            fail('repsMaxInvalid', at, `${exLabel}: "repsMax" must be an integer >= 1 or null.`)
            return
          }
          if (rawRepsMax < repsMin) {
            fail('repsMaxBelowMin', { ...at, max: rawRepsMax, min: repsMin }, `${exLabel}: "repsMax" (${rawRepsMax}) cannot be less than "repsMin" (${repsMin}).`)
            return
          }
          repsMax = rawRepsMax === repsMin ? null : rawRepsMax
        }

        const rawSuperset = rawEx.superset
        let supersetGroup: number | null = null
        if (rawSuperset !== undefined && rawSuperset !== null && rawSuperset !== '') {
          if ((typeof rawSuperset !== 'string' || !rawSuperset.trim()) && typeof rawSuperset !== 'number') {
            fail('supersetInvalid', at, `${exLabel}: "superset" must be a label like "A" or 1, or left out.`)
            return
          }
          const label = String(rawSuperset).trim().toLowerCase()
          if (label !== previousSupersetLabel) supersetCounter++
          supersetGroup = supersetCounter
          previousSupersetLabel = label
        } else {
          previousSupersetLabel = null
        }

        const notes = parseNotes(rawEx.notes, exLabel, at, fail)
        if (notes === undefined) return

        const custom = parseCustom(rawEx.custom)
        const { match, suggestions } = matchExercise(requestedId, requestedName, catalog, custom === null)
        if (!match && !requestedName) {
          fail('unknownExerciseId', { ...at, id: requestedId ?? '' }, `${exLabel}: Unknown exerciseId "${requestedId}". Give the exercise's name too.`)
          return
        }
        if (match && requestedId && match.matchKind !== 'exact_id') {
          const message = `${exLabel}: Unknown exerciseId "${requestedId}", matched by name to "${match.exercise.name}".`
          warnings.push(message)
          warningIssues.push({ code: 'matchedByName', params: { ...at, id: requestedId, name: match.exercise.name }, message })
        }

        parsedExercises.push({
          exerciseId: match?.exercise.id ?? null,
          exerciseName: match?.exercise.name ?? requestedName ?? '',
          requestedId,
          requestedName,
          matchKind: match?.matchKind ?? null,
          reviewKey: importReviewKey(requestedName, requestedId),
          suggestions,
          custom,
          sets,
          repsMin,
          repsMax,
          targetSeconds,
          supersetGroup,
          notes,
        })
      })

      if (parsedExercises.length > 0 && errors.length === 0) {
        routines.push({
          name: routineName,
          notes: routineNotes ?? null,
          exercises: parsedExercises,
        })
      }
    })

    return {
      routines: errors.length === 0 ? routines : [],
      errors,
      warnings,
      issues,
      warningIssues,
    }
  }
}
