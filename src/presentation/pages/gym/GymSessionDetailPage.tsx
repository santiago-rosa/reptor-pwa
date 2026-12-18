import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'
import { useGymMemberStore } from '../../stores/gymMemberStore'
import { useOrganizationStore } from '../../stores/organizationStore'
import { SessionDetailView } from '../../components/SessionDetailView'
import { ReviewBadge, SessionReviewPanel } from '../../components/SessionReview'
import { useErrorText, useT } from '../../i18n/useT'
import { gymMemberWorkoutsPath } from '../../utils/gymLinks'

type Result = { key: string; status: 'ready'; session: WorkoutSession } | { key: string; status: 'missing'; error?: string }

/**
 * `/gyms/:orgId/members/:memberId/workouts/:sessionId` (P36.6): one of a member's workouts, read-only,
 * with the feedback panel. Every coach of the gym (and the owner) can leave feedback; one feedback
 * per workout, and the member sees who wrote it. Reuses Trainer Mode's workout and review views.
 */
export function GymSessionDetailPage() {
  const t = useT()
  const errorOf = useErrorText()
  const { orgId = '', memberId = '', sessionId = '' } = useParams()
  const member = useOrganizationStore((s) =>
    s.management?.orgId === orgId ? s.management.people.find((p) => p.userId === memberId && p.role === 'member') : undefined,
  )
  const name = member ? member.fullName?.trim() || member.email : t.clientSession.thisClient
  const key = `${memberId}/${sessionId}`
  const [result, setResult] = useState<Result | null>(null)
  const state = result?.key === key ? result : null

  useEffect(() => {
    let cancelled = false
    const key = `${memberId}/${sessionId}`
    useGymMemberStore
      .getState()
      .fetchSession(memberId, sessionId)
      .then((session) => {
        if (!cancelled) setResult(session ? { key, status: 'ready', session } : { key, status: 'missing' })
      })
      .catch((err: unknown) => {
        if (!cancelled) setResult({ key, status: 'missing', error: err instanceof Error ? err.message : undefined })
      })
    return () => {
      cancelled = true
    }
  }, [memberId, sessionId])

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-16">
      <Link to={gymMemberWorkoutsPath(orgId, memberId)} className="text-sm text-muted hover:text-fg">
        ← {t.gymMember.backToWorkouts(name)}
      </Link>

      {!state && (
        <div className="space-y-4 animate-pulse" aria-label={t.clientSession.loading}>
          <div className="h-8 w-64 rounded-lg bg-raised" />
          <div className="h-36 rounded-2xl border border-line bg-surface" />
        </div>
      )}

      {state?.status === 'missing' && (
        <div className="rounded-2xl border border-line bg-surface/40 p-8 text-center">
          <h1 className="text-lg font-bold text-fg">{t.clientSession.notAvailable}</h1>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted">{state.error ? errorOf(state.error) : t.clientSession.notAvailableBody(name)}</p>
        </div>
      )}

      {state?.status === 'ready' && (
        <SessionDetailView
          session={state.session}
          badge={
            <span className="flex flex-wrap items-center justify-end gap-1.5">
              <ReviewBadge session={state.session} />
              <span className="inline-flex items-center rounded-full border border-line-strong bg-raised/60 px-2.5 py-0.5 text-[11px] font-semibold text-tertiary">
                {t.clientSession.loggedBy(name)}
              </span>
            </span>
          }
          actions={
            <SessionReviewPanel
              key={state.session.id}
              session={state.session}
              clientName={name}
              onReview={async (review) => {
                const reviewed = await useGymMemberStore.getState().reviewSession(state.session.id, review)
                setResult({ key, status: 'ready', session: { ...state.session, ...reviewed } })
                return reviewed
              }}
            />
          }
        />
      )}
    </div>
  )
}
