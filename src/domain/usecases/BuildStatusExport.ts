import type { Plan } from '../entities/Plan'
import type { Routine, RoutineExercise } from '../entities/Routine'
import {
  isTimedSet,
  isWorkingSet,
  setTypeOf,
  workingVolume,
  type SessionExercise,
  type SetType,
  type WorkoutSession,
} from '../entities/WorkoutSession'

/** How far back the workouts, activity and progress go (P43.1); plans are always complete */
export type StatusExportPeriod = '4w' | '12w' | 'all'

export const STATUS_EXPORT_PERIODS: readonly StatusExportPeriod[] = ['4w', '12w', 'all']

const PERIOD_DAYS: Record<StatusExportPeriod, number | null> = { '4w': 28, '12w': 84, all: null }

export const STATUS_EXPORT_FORMAT = 'reptor.athlete-status'
/** Raise it when a change would break someone reading the file */
export const STATUS_EXPORT_VERSION = 1

/** Read by the AI chat the file is pasted into, so it needs no other context */
const ABOUT =
  "An athlete's training status exported from Reptor, a workout tracker. " +
  '`plans` and `routinesWithoutPlan` are what is prescribed; `lastDone` and `timesDoneInPeriod` show which routines are really being done. ' +
  '`workouts` is what was logged in the period, newest first; only completed sets are listed and `setsSkipped` counts the rest. ' +
  '`progress` compares the first, latest and best workout of each exercise in the period. ' +
  'Weights are in kg; 0 means bodyweight or no load entered. Volume is weight x reps, without warm-up or timed sets. ' +
  'RPE goes from 1 to 10. `feeling` goes from 1 (awful) to 5 (great). Dates are local. A missing field means it was not recorded.'

export interface ExportedRoutineExercise {
  exerciseName: string
  sets: number
  repsMin?: number
  repsMax?: number
  durationSeconds?: number
  /** Exercises of a routine sharing a label are done as one superset or circuit */
  superset?: string
  notes?: string
}

export interface ExportedRoutine {
  name: string
  writtenBy?: 'athlete' | 'coach'
  notes?: string
  /** Last time it was done, in the whole history */
  lastDone?: string
  timesDoneInPeriod: number
  exercises: ExportedRoutineExercise[]
}

export interface ExportedProgressPoint {
  date: string
  maxWeightKg: number
  /** Most reps done with maxWeightKg; absent when that weight was only used for time */
  repsAtMaxWeight?: number
  volumeKg: number
  longestSeconds?: number
}

export interface ExportedSet {
  /** Absent for a normal set */
  type?: Exclude<SetType, 'normal'>
  weightKg: number
  reps?: number
  durationSeconds?: number
  rpe?: number
}

export interface ExportedWorkout {
  date: string
  title: string
  durationMinutes?: number
  feeling?: number
  feelingNote?: string
  coachFeedback?: string
  exercises: { exerciseName: string; athleteNotes?: string; sets: ExportedSet[]; setsSkipped?: number }[]
}

export interface StatusExport {
  format: typeof STATUS_EXPORT_FORMAT
  version: typeof STATUS_EXPORT_VERSION
  about: string
  exportedAt: string
  period: { from: string | null; to: string }
  athlete: { name?: string }
  activity: { lastWorkout?: string; workoutsInPeriod: number; workoutsPerWeek: number; volumeKgInPeriod: number }
  plans: { name: string; writtenBy?: 'athlete' | 'coach'; routines: ExportedRoutine[] }[]
  routinesWithoutPlan: ExportedRoutine[]
  progress: {
    exerciseName: string
    timesDone: number
    first: ExportedProgressPoint
    latest: ExportedProgressPoint
    best: ExportedProgressPoint
  }[]
  workouts: ExportedWorkout[]
}

export interface StatusExportInput {
  athleteName?: string | null
  plans: readonly Plan[]
  routines: readonly Routine[]
  sessions: readonly WorkoutSession[]
  period: StatusExportPeriod
  /** An exercise's name in the app's language */
  exerciseName: (exercise: Pick<RoutineExercise, 'exerciseName' | 'exerciseNameEs'>) => string
  now?: Date
}

const DAY_MS = 86_400_000
const time = (value: string | Date) => new Date(value).getTime()
const round = (value: number, decimals = 1) => Number(value.toFixed(decimals))
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)

/** YYYY-MM-DD on the device's calendar: an evening workout must not move to the next day */
export function localDay(value: string | Date): string {
  const d = new Date(value)
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}

function writtenBy(item: Pick<Plan, 'createdBy' | 'userId'>): { writtenBy?: 'athlete' | 'coach' } {
  if (!item.createdBy || !item.userId) return {}
  return { writtenBy: item.createdBy === item.userId ? 'athlete' : 'coach' }
}

function progressPoint(startedAt: string | Date, exercises: SessionExercise[]): ExportedProgressPoint | null {
  const sets = exercises.flatMap((ex) => ex.sets).filter(isWorkingSet)
  if (sets.length === 0) return null
  const maxWeightKg = Math.max(...sets.map((s) => s.weightKg))
  const repsAtMax = sets.filter((s) => s.weightKg === maxWeightKg && !isTimedSet(s)).map((s) => s.reps)
  const seconds = Math.max(0, ...sets.map((s) => s.durationSeconds ?? 0))
  return {
    date: localDay(startedAt),
    maxWeightKg,
    ...(repsAtMax.length > 0 ? { repsAtMaxWeight: Math.max(...repsAtMax) } : {}),
    volumeKg: round(workingVolume(sets)),
    ...(seconds > 0 ? { longestSeconds: seconds } : {}),
  }
}

/** Heaviest wins, then most reps at that weight, then longest: also ranks bodyweight and timed work */
const compareResults = (a: ExportedProgressPoint, b: ExportedProgressPoint) =>
  a.maxWeightKg - b.maxWeightKg ||
  (a.repsAtMaxWeight ?? 0) - (b.repsAtMaxWeight ?? 0) ||
  (a.longestSeconds ?? 0) - (b.longestSeconds ?? 0)

/**
 * What an athlete is training and how it's going, as one self-explanatory file (P43.1). Built only
 * from data the viewer has already loaded, so RLS has decided what's in it. Never add emails, ids,
 * payments or coaches' names: the file is meant to be pasted into an AI chat.
 */
export function buildStatusExport(input: StatusExportInput): StatusExport {
  const { plans, routines, sessions, period, exerciseName, now = new Date() } = input
  const nameOf = (ex: Pick<RoutineExercise, 'exerciseName' | 'exerciseNameEs'>) => exerciseName(ex)

  const finished = sessions.filter((s) => s.finishedAt).sort((a, b) => time(b.startedAt) - time(a.startedAt))
  const oldest = finished[finished.length - 1]
  const days = PERIOD_DAYS[period]
  const since = days === null ? (oldest ? time(oldest.startedAt) : null) : now.getTime() - days * DAY_MS
  const recent = finished.filter((s) => since !== null && time(s.startedAt) >= since)

  // Someone who started 2 weeks ago isn't averaged over 12; under a week counts as one
  const countedFrom = Math.max(since ?? now.getTime(), oldest ? time(oldest.startedAt) : now.getTime())
  const weeks = Math.max(1, (now.getTime() - countedFrom) / (7 * DAY_MS))

  const exportRoutine = (routine: Routine): ExportedRoutine => {
    const last = finished.find((s) => s.routineId === routine.id)
    return {
      name: routine.name,
      ...writtenBy(routine),
      ...(routine.notes ? { notes: routine.notes } : {}),
      ...(last ? { lastDone: localDay(last.startedAt) } : {}),
      timesDoneInPeriod: recent.filter((s) => s.routineId === routine.id).length,
      exercises: [...routine.exercises]
        .sort((a, b) => a.orderIndex - b.orderIndex)
        .map((ex) => ({
          exerciseName: nameOf(ex),
          sets: ex.sets,
          // A timed exercise's reps are only a placeholder (P27.3)
          ...(ex.targetSeconds != null
            ? { durationSeconds: ex.targetSeconds }
            : { repsMin: ex.repsMin, ...(ex.repsMax != null ? { repsMax: ex.repsMax } : {}) }),
          ...(ex.supersetGroup != null ? { superset: String(ex.supersetGroup) } : {}),
          ...(ex.notes ? { notes: ex.notes } : {}),
        })),
    }
  }

  const ownPlans = plans.filter((p) => !p.isTemplate).sort(byName)
  const ownRoutines = routines.filter((r) => !r.isTemplate).sort(byName)
  const planIds = new Set(ownPlans.map((p) => p.id))

  const progress = new Map<string, StatusExport['progress'][number]>()
  // Oldest first, so the first point seen is `first` and the last one `latest`
  for (const session of [...recent].reverse()) {
    for (const id of new Set(session.exercises.map((ex) => ex.exerciseId))) {
      const same = session.exercises.filter((ex) => ex.exerciseId === id)
      const point = progressPoint(session.startedAt, same)
      if (!point) continue
      const entry = progress.get(id)
      if (!entry) {
        progress.set(id, { exerciseName: nameOf(same[0]!), timesDone: 1, first: point, latest: point, best: point })
      } else {
        entry.timesDone += 1
        entry.latest = point
        if (compareResults(point, entry.best) > 0) entry.best = point
      }
    }
  }

  return {
    format: STATUS_EXPORT_FORMAT,
    version: STATUS_EXPORT_VERSION,
    about: ABOUT,
    exportedAt: now.toISOString(),
    period: { from: since === null ? null : localDay(new Date(since)), to: localDay(now) },
    athlete: input.athleteName?.trim() ? { name: input.athleteName.trim() } : {},
    activity: {
      ...(finished[0] ? { lastWorkout: localDay(finished[0].startedAt) } : {}),
      workoutsInPeriod: recent.length,
      workoutsPerWeek: round(recent.length / weeks),
      volumeKgInPeriod: round(recent.reduce((sum, s) => sum + s.exercises.reduce((v, ex) => v + workingVolume(ex.sets), 0), 0)),
    },
    plans: ownPlans.map((plan) => ({
      name: plan.name,
      ...writtenBy(plan),
      routines: ownRoutines.filter((r) => r.planId === plan.id).map(exportRoutine),
    })),
    routinesWithoutPlan: ownRoutines.filter((r) => !r.planId || !planIds.has(r.planId)).map(exportRoutine),
    progress: [...progress.values()].sort((a, b) => b.timesDone - a.timesDone || a.exerciseName.localeCompare(b.exerciseName)),
    workouts: recent.map((session) => {
      const minutes = Math.round((time(session.finishedAt!) - time(session.startedAt)) / 60_000)
      return {
        date: localDay(session.startedAt),
        title: session.title,
        ...(minutes > 0 ? { durationMinutes: minutes } : {}),
        ...(session.feeling != null ? { feeling: session.feeling } : {}),
        ...(session.feelingNote ? { feelingNote: session.feelingNote } : {}),
        ...(session.trainerFeedback ? { coachFeedback: session.trainerFeedback } : {}),
        exercises: [...session.exercises]
          .sort((a, b) => a.orderIndex - b.orderIndex)
          .map((ex) => {
            const done = ex.sets.filter((s) => s.isCompleted)
            const skipped = ex.sets.length - done.length
            return {
              exerciseName: nameOf(ex),
              ...(ex.athleteNotes ? { athleteNotes: ex.athleteNotes } : {}),
              sets: done.map((s): ExportedSet => {
                const type = setTypeOf(s)
                return {
                  ...(type !== 'normal' ? { type } : {}),
                  weightKg: s.weightKg,
                  ...(s.durationSeconds != null ? { durationSeconds: s.durationSeconds } : { reps: s.reps }),
                  ...(s.rpe != null ? { rpe: s.rpe } : {}),
                }
              }),
              ...(skipped > 0 ? { setsSkipped: skipped } : {}),
            }
          }),
      }
    }),
  }
}

/** `reptor-ana-perez-2026-12-29.json`: plain ASCII, so every phone and chat accepts it */
export function statusExportFileName(athleteName: string | null | undefined, now = new Date()): string {
  const slug = (athleteName ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  return `reptor-${slug || 'status'}-${localDay(now)}.json`
}
