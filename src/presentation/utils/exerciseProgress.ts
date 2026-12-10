import { isWorkingSet, workingVolume, type WorkoutSession } from '@/domain/entities/WorkoutSession'
import { localizedExerciseName } from '../i18n/exerciseName'
import { LOCALE_TAG, type Language } from '../i18n/languages'
import { DICTIONARIES } from '../i18n/dictionaries'

export interface LoggedExercise {
  id: string
  name: string
}

export interface ExerciseProgressPoint {
  date: string
  maxWeight: number
  totalVolume: number
  /** Longest timed set, in seconds (P27.3); 0 when the exercise had no timed sets that day */
  maxDuration: number
}

/**
 * Unique exercises with at least one working set (completed, not a warm-up) across finished sessions,
 * named in the given language (P25.1) and sorted alphabetically.
 */
export function getLoggedExercises(sessions: WorkoutSession[], language: Language = 'en'): LoggedExercise[] {
  const byId = new Map<string, string>()

  for (const session of sessions) {
    if (!session.finishedAt) continue
    for (const exercise of session.exercises) {
      if (byId.has(exercise.exerciseId)) continue
      if (!exercise.sets.some(isWorkingSet)) continue
      const name = localizedExerciseName({ name: exercise.exerciseName, nameEs: exercise.exerciseNameEs }, language)
      byId.set(exercise.exerciseId, name ?? DICTIONARIES[language].unknownExercise)
    }
  }

  return Array.from(byId.entries())
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, LOCALE_TAG[language]))
}

/**
 * Per-session max weight, total volume (Σ weight × reps, timed sets add none) and longest timed set for the working sets
 * (completed, warm-ups left out, P24.1) of the given exercise, sorted oldest-first (chart-friendly order).
 */
export function getExerciseProgressData(
  sessions: WorkoutSession[],
  exerciseId: string
): ExerciseProgressPoint[] {
  const points: ExerciseProgressPoint[] = []

  for (const session of sessions) {
    if (!session.finishedAt) continue

    const completedSets = session.exercises
      .filter((ex) => ex.exerciseId === exerciseId)
      .flatMap((ex) => ex.sets)
      .filter(isWorkingSet)

    if (completedSets.length === 0) continue

    const maxWeight = Math.max(...completedSets.map((s) => s.weightKg))
    const totalVolume = workingVolume(completedSets)
    const maxDuration = Math.max(0, ...completedSets.map((s) => s.durationSeconds ?? 0))
    const date = typeof session.startedAt === 'string' ? session.startedAt : session.startedAt.toISOString()

    points.push({ date, maxWeight, totalVolume, maxDuration })
  }

  return points.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
}
