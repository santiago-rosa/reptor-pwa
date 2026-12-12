import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'
import { useClientDetailStore } from '../../stores/clientDetailStore'
import { useTrainerClientsStore } from '../../stores/trainerClientsStore'
import { SessionDetailView } from '../../components/SessionDetailView'
import { ReviewBadge, SessionReviewPanel, TrainerFeedbackCard } from '../../components/SessionReview'
import { clientDisplayName } from '../../utils/clientRoster'
import { clientHistoryPath } from '../../utils/clientDetail'
import { useErrorText, useLanguage, useT } from '../../i18n/useT'

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; session: WorkoutSession }
  | { status: 'missing'; error?: string }

/** A finished load, tagged with the client/session it belongs to */
type LoadResult = Exclude<LoadState, { status: 'loading' }> & { key: string }

/**
 * `/trainer/clients/:clientId/history/:sessionId` (P19.2): one of the client's logged workouts,
 * read-only. Trainers never edit sessions (ADR 4). RLS decides what's visible: an archived
 * coach only gets sessions from before the unlink date, so later ones show as not found.
 */
export function TrainerSessionDetailPage() {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const { clientId = '', sessionId = '' } = useParams()
  const link = useTrainerClientsStore((s) =>
    s.clients.find((c) => c.clientId === clientId && c.status === 'active') ??
    s.clients.find((c) => c.clientId === clientId && c.status === 'archived')
  )
  const name = link ? clientDisplayName(link, language) : t.clientSession.thisClient
  // Only an active coach may review (the database checks it too); an ex-coach reads the feedback
  const canReview = link?.status === 'active'
  const key = `${clientId}/${sessionId}`
  const [result, setResult] = useState<LoadResult | null>(null)
  // Until the result for *this* session arrives (first load or navigating to another one), show loading
  const state: LoadState = result?.key === key ? result : { status: 'loading' }

  // The client's name comes from the roster (already loaded when arriving from the client page)
  useEffect(() => {
    void useTrainerClientsStore.getState().fetchClients()
  }, [])

  useEffect(() => {
    let cancelled = false
    const key = `${clientId}/${sessionId}`
    useClientDetailStore
      .getState()
      .fetchSession(clientId, sessionId)
      .then((session) => {
        if (!cancelled) setResult(session ? { key, status: 'ready', session } : { key, status: 'missing' })
      })
      .catch((err: unknown) => {
        if (!cancelled) setResult({ key, status: 'missing', error: err instanceof Error ? err.message : undefined })
      })
    return () => {
      cancelled = true
    }
  }, [clientId, sessionId])

  const back = (
    <Link
      to={clientHistoryPath(clientId)}
      className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-400 hover:text-white transition-colors"
    >
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
      </svg>
      {link ? t.clientSession.backToHistoryOf(name) : t.clientSession.backToHistory}
    </Link>
  )

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-16">
      <div>{back}</div>

      {state.status === 'loading' && (
        <div className="space-y-4 animate-pulse" aria-label={t.clientSession.loading}>
          <div className="h-8 w-64 rounded-lg bg-gray-800" />
          <div className="grid grid-cols-3 gap-3">
            <div className="h-20 rounded-2xl border border-gray-800 bg-gray-900" />
            <div className="h-20 rounded-2xl border border-gray-800 bg-gray-900" />
            <div className="h-20 rounded-2xl border border-gray-800 bg-gray-900" />
          </div>
          <div className="h-36 rounded-2xl border border-gray-800 bg-gray-900" />
        </div>
      )}

      {state.status === 'missing' && (
        <div className="rounded-2xl border border-gray-800 bg-gray-900/40 p-8 text-center">
          <h1 className="text-lg font-bold text-white">{t.clientSession.notAvailable}</h1>
          <p className="mx-auto mt-2 max-w-sm text-sm text-gray-400">
            {state.error ? errorOf(state.error) : t.clientSession.notAvailableBody(name)}
          </p>
        </div>
      )}

      {state.status === 'ready' && (
        <SessionDetailView
          session={state.session}
          badge={
            <span className="flex flex-wrap items-center justify-end gap-1.5">
              <ReviewBadge session={state.session} />
              <span className="inline-flex items-center rounded-full border border-gray-700 bg-gray-800/60 px-2.5 py-0.5 text-[11px] font-semibold text-gray-300">
                {t.clientSession.loggedBy(name)}
              </span>
            </span>
          }
          actions={
            canReview ? (
              <SessionReviewPanel
                key={state.session.id}
                session={state.session}
                clientName={name}
                onReview={async (review) => {
                  const result = await useClientDetailStore.getState().reviewSession(state.session.id, review)
                  setResult({ key, status: 'ready', session: { ...state.session, ...result } })
                  // Keep the "needs your feedback" list in step (P30.2): reviewed drops it, unmarked brings it back
                  const { id, title, startedAt, feeling } = state.session
                  useTrainerClientsStore
                    .getState()
                    .syncPendingReview({ sessionId: id, clientId, title, startedAt, feeling }, Boolean(result.reviewedAt))
                  return result
                }}
              />
            ) : (
              <TrainerFeedbackCard session={state.session} />
            )
          }
        />
      )}
    </div>
  )
}
