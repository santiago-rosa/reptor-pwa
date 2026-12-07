import { useEffect, useMemo } from 'react'
import { useWorkoutHistoryStore } from '@/presentation/stores/workoutHistoryStore'
import { useOfflineQueueStore } from '@/presentation/stores/offlineQueueStore'
import { mergeSessionsWithQueue } from '@/presentation/utils/sessionMerge'
import { ExerciseProgressView } from '@/presentation/components/ExerciseProgressView'
import { EmptyState } from '@/presentation/components/EmptyState'
import { listView } from '@/presentation/utils/listView'

export function ProgressPage() {
  const sessions = useWorkoutHistoryStore((s) => s.sessions)
  const loading = useWorkoutHistoryStore((s) => s.loading)
  const error = useWorkoutHistoryStore((s) => s.error)
  const hydrated = useWorkoutHistoryStore((s) => s._hasHydrated)
  const lastFetchedAt = useWorkoutHistoryStore((s) => s.lastFetchedAt)
  const fetchSessions = useWorkoutHistoryStore((s) => s.fetchSessions)
  const revalidate = useWorkoutHistoryStore((s) => s.revalidate)
  const pendingSessions = useOfflineQueueStore((s) => s.pendingSessions)

  // Cached history shows at once; refetch quietly only when it's stale (P22.2)
  useEffect(() => {
    void revalidate()
  }, [revalidate])

  const mergedSessions = useMemo(
    () => mergeSessionsWithQueue(sessions, pendingSessions),
    [sessions, pendingSessions]
  )
  const view = listView({ hydrated, loading, lastFetchedAt, error, count: mergedSessions.length })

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

      {view === 'loading' && (
        <div className="flex flex-col items-center justify-center py-12 text-gray-500">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-sm">Loading progress...</p>
        </div>
      )}

      {view !== 'hidden' && (
      <ExerciseProgressView
        sessions={mergedSessions}
        emptyState={
          view === 'ready' && !error ? (
            <EmptyState
              title="No progress data yet"
              description="Complete and finish a workout to start tracking your strength and volume over time."
            />
          ) : null
        }
      />
      )}
    </div>
  )
}
