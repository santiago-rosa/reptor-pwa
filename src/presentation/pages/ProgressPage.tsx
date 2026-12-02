import { useEffect, useMemo } from 'react'
import { useWorkoutHistoryStore } from '@/presentation/stores/workoutHistoryStore'
import { useOfflineQueueStore } from '@/presentation/stores/offlineQueueStore'
import { mergeSessionsWithQueue } from '@/presentation/utils/sessionMerge'
import { ExerciseProgressView } from '@/presentation/components/ExerciseProgressView'
import { EmptyState } from '@/presentation/components/EmptyState'

export function ProgressPage() {
  const { sessions, loading, error, fetchSessions } = useWorkoutHistoryStore()
  const pendingSessions = useOfflineQueueStore((s) => s.pendingSessions)

  useEffect(() => {
    fetchSessions(true)
  }, [fetchSessions])

  const mergedSessions = useMemo(
    () => mergeSessionsWithQueue(sessions, pendingSessions),
    [sessions, pendingSessions]
  )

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

      <ExerciseProgressView
        sessions={mergedSessions}
        emptyState={
          !loading && !error ? (
            <EmptyState
              title="No progress data yet"
              description="Complete and finish a workout to start tracking your strength and volume over time."
            />
          ) : null
        }
      />
    </div>
  )
}
