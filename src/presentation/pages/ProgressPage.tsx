import { useEffect, useMemo, useState } from 'react'
import { useWorkoutHistoryStore } from '@/presentation/stores/workoutHistoryStore'
import { useOfflineQueueStore } from '@/presentation/stores/offlineQueueStore'
import { mergeSessionsWithQueue } from '@/presentation/utils/sessionMerge'
import { getLoggedExercises, getExerciseProgressData } from '@/presentation/utils/exerciseProgress'
import { ProgressChart, type ProgressMetric } from '@/presentation/components/ProgressChart'
import { EmptyState } from '@/presentation/components/EmptyState'

export function ProgressPage() {
  const { sessions, loading, error, fetchSessions } = useWorkoutHistoryStore()
  const pendingSessions = useOfflineQueueStore((s) => s.pendingSessions)

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedExerciseId, setSelectedExerciseId] = useState<string | null>(null)
  const [metric, setMetric] = useState<ProgressMetric>('maxWeight')

  useEffect(() => {
    fetchSessions(true)
  }, [fetchSessions])

  const mergedSessions = useMemo(
    () => mergeSessionsWithQueue(sessions, pendingSessions),
    [sessions, pendingSessions]
  )

  const loggedExercises = useMemo(() => getLoggedExercises(mergedSessions), [mergedSessions])

  const filteredExercises = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) return loggedExercises
    return loggedExercises.filter((ex) => ex.name.toLowerCase().includes(query))
  }, [loggedExercises, searchQuery])

  const progressData = useMemo(
    () => (selectedExerciseId ? getExerciseProgressData(mergedSessions, selectedExerciseId) : []),
    [mergedSessions, selectedExerciseId]
  )

  const selectedExerciseName = loggedExercises.find((ex) => ex.id === selectedExerciseId)?.name

  return (
    <div className="space-y-6 pb-12">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-white">Progress</h1>
        <p className="text-sm text-gray-400">Track strength and volume over time</p>
      </header>

      {error && (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => fetchSessions(true)}
            className="shrink-0 rounded-lg bg-red-500/20 px-3 py-1 text-xs font-semibold text-red-300 hover:bg-red-500/30 transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {loading && mergedSessions.length === 0 && (
        <div className="flex flex-col items-center justify-center py-12 text-gray-500">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-sm">Loading progress...</p>
        </div>
      )}

      {!loading && loggedExercises.length === 0 && !error && (
        <EmptyState
          title="No progress data yet"
          description="Complete and finish a workout to start tracking your strength and volume over time."
        />
      )}

      {loggedExercises.length > 0 && (
        <>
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
                    onClick={() => setSelectedExerciseId(exercise.id)}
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
            <p className="text-center text-sm text-gray-500 py-8">
              Select an exercise above to see your progress.
            </p>
          ) : progressData.length === 0 ? (
            <p className="text-center text-sm text-gray-500 py-8">
              No logged sets found for {selectedExerciseName}.
            </p>
          ) : (
            <div className="rounded-xl border border-gray-800 bg-gray-900/60 p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">{selectedExerciseName}</h2>
                <div className="flex rounded-lg bg-gray-950 border border-gray-800 p-0.5">
                  {(['maxWeight', 'totalVolume'] as ProgressMetric[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMetric(m)}
                      className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                        metric === m ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'
                      }`}
                    >
                      {m === 'maxWeight' ? 'Max Weight' : 'Total Volume'}
                    </button>
                  ))}
                </div>
              </div>
              <ProgressChart data={progressData} metric={metric} />
            </div>
          )}
        </>
      )}
    </div>
  )
}
