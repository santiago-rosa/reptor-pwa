import { useMemo, useState, type ReactNode } from 'react'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'
import { getLoggedExercises, getExerciseProgressData } from '@/presentation/utils/exerciseProgress'
import { ProgressChart, type ProgressMetric } from '@/presentation/components/ProgressChart'
import { searchByName } from '@/presentation/utils/exerciseSearch'
import { useLanguage } from '@/presentation/i18n/useT'

const METRIC_LABELS: Record<ProgressMetric, string> = {
  maxWeight: 'Max Weight',
  totalVolume: 'Total Volume',
  maxDuration: 'Longest Time',
}

interface ExerciseProgressViewProps {
  /** Any user's sessions: the athlete's own, or a trainer's client's */
  sessions: WorkoutSession[]
  /** Rendered when no exercise has a completed set yet (null renders nothing) */
  emptyState?: ReactNode
  /** Hint shown before an exercise is picked */
  selectPrompt?: string
}

/** Exercise search + pills + metric toggle + chart. Store-free so it works for any user's sessions. */
export function ExerciseProgressView({
  sessions,
  emptyState = null,
  selectPrompt = 'Select an exercise above to see your progress.',
}: ExerciseProgressViewProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedExerciseId, setSelectedExerciseId] = useState<string | null>(null)
  /** The metric the user picked; null = the exercise's first one */
  const [metric, setMetric] = useState<ProgressMetric | null>(null)

  const language = useLanguage()
  const loggedExercises = useMemo(() => getLoggedExercises(sessions, language), [sessions, language])

  const filteredExercises = useMemo(
    () => searchByName(loggedExercises, searchQuery, (ex) => [ex.name]),
    [loggedExercises, searchQuery]
  )

  const progressData = useMemo(
    () => (selectedExerciseId ? getExerciseProgressData(sessions, selectedExerciseId) : []),
    [sessions, selectedExerciseId]
  )

  const selectedExerciseName = loggedExercises.find((ex) => ex.id === selectedExerciseId)?.name
  // A timed exercise (P27.3) charts its longest time, and its weight for loaded holds; volume means nothing there
  const metrics: ProgressMetric[] = progressData.some((p) => p.maxDuration > 0)
    ? ['maxDuration', 'maxWeight']
    : ['maxWeight', 'totalVolume']
  const shownMetric = metric && metrics.includes(metric) ? metric : metrics[0]!

  if (loggedExercises.length === 0) return <>{emptyState}</>

  return (
    <div className="space-y-6">
      <div className="relative">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search exercises..."
          className="w-full bg-gray-900 border border-gray-800 rounded-xl pl-4 pr-9 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {filteredExercises.length === 0 ? (
          <p className="text-sm text-gray-500">No exercises match your search.</p>
        ) : (
          filteredExercises.map((exercise) => {
            const isSelected = exercise.id === selectedExerciseId
            return (
              <button
                key={exercise.id}
                type="button"
                onClick={() => {
                  setSelectedExerciseId(exercise.id)
                  setMetric(null)
                }}
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  isSelected
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-900 border border-gray-800 text-gray-300 hover:text-white'
                }`}
              >
                {exercise.name}
              </button>
            )
          })
        )}
      </div>

      {!selectedExerciseId ? (
        <p className="text-center text-sm text-gray-500 py-8">{selectPrompt}</p>
      ) : progressData.length === 0 ? (
        <p className="text-center text-sm text-gray-500 py-8">
          No logged sets found for {selectedExerciseName}.
        </p>
      ) : (
        <div className="rounded-xl border border-gray-800 bg-gray-900/60 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">{selectedExerciseName}</h2>
            <div className="flex rounded-lg bg-gray-950 border border-gray-800 p-0.5">
              {metrics.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMetric(m)}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                    shownMetric === m ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  {METRIC_LABELS[m]}
                </button>
              ))}
            </div>
          </div>
          <ProgressChart data={progressData} metric={shownMetric} />
        </div>
      )}
    </div>
  )
}
