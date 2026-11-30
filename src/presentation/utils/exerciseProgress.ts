import type { WorkoutSession } from '@/domain/entities/WorkoutSession'

export interface LoggedExercise {
  id: string
  name: string
}

export interface ExerciseProgressPoint {
  date: string
  maxWeight: number
  totalVolume: number
}

/**
 * Unique exercises with at least one completed set across finished sessions,
 * sorted alphabetically by name.
 */
export function getLoggedExercises(sessions: WorkoutSession[]): LoggedExercise[] {
  const byId = new Map<string, string>()

  for (const session of sessions) {
    if (!session.finishedAt) continue
    for (const exercise of session.exercises) {
      if (byId.has(exercise.exerciseId)) continue
      const hasCompletedSet = exercise.sets.some((s) => s.isCompleted)
      if (!hasCompletedSet) continue
      byId.set(exercise.exerciseId, exercise.exerciseName ?? 'Unknown exercise')
    }
  }

  return Array.from(byId.entries())
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * Per-session max weight and total volume (Σ weight × reps) for completed sets
 * of the given exercise, sorted oldest-first (chart-friendly order).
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
      .filter((s) => s.isCompleted)

    if (completedSets.length === 0) continue

    const maxWeight = Math.max(...completedSets.map((s) => s.weightKg))
    const totalVolume = completedSets.reduce((sum, s) => sum + s.weightKg * s.reps, 0)
    const date = typeof session.startedAt === 'string' ? session.startedAt : session.startedAt.toISOString()

    points.push({ date, maxWeight, totalVolume })
  }

  return points.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
}
