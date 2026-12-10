import { useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useWorkoutHistoryStore } from '../stores/workoutHistoryStore'
import { useOfflineQueueStore } from '../stores/offlineQueueStore'
import { mergeSessionsWithQueue } from '../utils/sessionMerge'
import { SessionSummaryCard } from '../components/SessionSummaryCard'
import { EmptyState } from '../components/EmptyState'
import { listView } from '../utils/listView'
import { useErrorText, useT } from '../i18n/useT'

export function WorkoutHistoryPage() {
  const t = useT()
  const errorOf = useErrorText()
  const navigate = useNavigate()
  const sessions = useWorkoutHistoryStore((s) => s.sessions)
  const loading = useWorkoutHistoryStore((s) => s.loading)
  const error = useWorkoutHistoryStore((s) => s.error)
  const hydrated = useWorkoutHistoryStore((s) => s._hasHydrated)
  const lastFetchedAt = useWorkoutHistoryStore((s) => s.lastFetchedAt)
  const fetchSessions = useWorkoutHistoryStore((s) => s.fetchSessions)
  const revalidate = useWorkoutHistoryStore((s) => s.revalidate)
  const pendingSessions = useOfflineQueueStore((s) => s.pendingSessions)

  const mergedSessions = useMemo(
    () => mergeSessionsWithQueue(sessions, pendingSessions),
    [sessions, pendingSessions]
  )
  const pendingIds = useMemo(() => new Set(pendingSessions.map((s) => s.id)), [pendingSessions])

  const view = listView({ hydrated, loading, lastFetchedAt, error, count: mergedSessions.length })

  // Cached history shows at once; refetch quietly only when it's stale (P22.2)
  useEffect(() => {
    void revalidate()
  }, [revalidate])

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">{t.history.title}</h1>
          <p className="text-sm text-gray-400">{t.history.subtitle}</p>
        </div>
        {mergedSessions.length > 0 && (
          <span className="rounded-full bg-blue-500/10 border border-blue-500/20 px-3 py-1 text-xs font-semibold text-blue-400">
            {mergedSessions.length} {mergedSessions.length === 1 ? 'workout' : 'workouts'}
          </span>
        )}
      </header>

      {/* Error Banner */}
      {error && (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400 flex items-center justify-between gap-3">
          <span>{errorOf(error)}</span>
          <button
            type="button"
            onClick={() => fetchSessions(true)}
            className="shrink-0 rounded-lg bg-red-500/20 px-3 py-1 text-xs font-semibold text-red-300 hover:bg-red-500/30 transition-colors"
          >
            {t.common.retry}
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {view === 'loading' && (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="animate-pulse rounded-2xl border border-gray-800 bg-gray-900/40 p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="h-4 w-32 rounded bg-gray-800" />
                <div className="h-4 w-16 rounded bg-gray-800" />
              </div>
              <div className="h-6 w-48 rounded bg-gray-800" />
              <div className="flex gap-4">
                <div className="h-4 w-20 rounded bg-gray-800" />
                <div className="h-4 w-20 rounded bg-gray-800" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {view === 'ready' && mergedSessions.length === 0 && !error && (
        <EmptyState
          title={t.history.emptyTitle}
          description={t.history.emptyBody}
          action={{
            label: t.history.goToRoutines,
            onClick: () => navigate('/routines'),
          }}
        />
      )}

      {/* Sessions List */}
      {mergedSessions.length > 0 && (
        <div className="space-y-3">
          {mergedSessions.map((session) => (
            <SessionSummaryCard
              key={session.id}
              session={session}
              isPendingSync={pendingIds.has(session.id)}
              onClick={() => navigate(`/history/${session.id}`)}
            />
          ))}
        </div>
      )}
    </div>
  )
}
