import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { GYM_QUIET_DAYS, type GymMemberActivity } from '@/domain/entities/Organization'
import { useOrganizationStore } from '../../stores/organizationStore'
import { useGymDashboardStore } from '../../stores/gymDashboardStore'
import { PendingFeedbackList } from '../../components/PendingFeedbackList'
import { summarizeGymActivity } from '../../utils/gymDashboard'
import { formatLastWorkout } from '../../utils/clientRoster'
import { gymInvitePath, gymMemberPath, gymMemberWorkoutsPath, gymSessionPath, gymSettingsPath } from '../../utils/gymLinks'
import { useErrorText, useLanguage, useT } from '../../i18n/useT'

const card = 'rounded-2xl border border-line bg-surface p-4'

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className={card}>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-bold tabular-nums text-fg">{value}</dd>
    </div>
  )
}

/**
 * `/gyms/:orgId/overview` (P36.7a), the gym's home for every staff member: head counts, workouts
 * waiting for feedback, members going quiet and recent activity. The owner reaches Settings here.
 */
export function GymOverviewPage() {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const { orgId = '' } = useParams()
  const isOwner = useOrganizationStore((s) => s.memberships?.find((m) => m.organization.id === orgId)?.role === 'owner')
  const management = useOrganizationStore((s) => s.management)
  const dashboardOrg = useGymDashboardStore((s) => s.orgId)
  const activity = useGymDashboardStore((s) => s.activity)
  const pendingReviews = useGymDashboardStore((s) => s.pendingReviews)
  const error = useGymDashboardStore((s) => s.error)
  const o = t.gymOverview

  // Fresh on every visit, so feedback left on a workout page drops out of the list
  useEffect(() => {
    void useGymDashboardStore.getState().fetch(orgId)
  }, [orgId])

  const people = management?.orgId === orgId ? management.people : null
  const mine = dashboardOrg === orgId
  // Relative days ("Yesterday") are counted from when the page opened
  const [now] = useState(() => new Date())
  const summary = useMemo(() => (mine && activity ? summarizeGymActivity(activity, now) : null), [mine, activity, now])

  const nameOf = (userId: string) => {
    const person = people?.find((p) => p.userId === userId)
    return person ? person.fullName?.trim() || person.email : t.profileMenu.fallbackName
  }
  const coaches = people ? people.filter((p) => p.role !== 'member').length : '–'

  const memberRow = (a: GymMemberActivity, detail: string, to: string) => {
    const name = nameOf(a.userId)
    return (
      <li key={a.userId}>
        <Link
          to={to}
          aria-label={o.openMember(name)}
          className="flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 hover:bg-raised/60"
        >
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-fg">{name}</span>
            <span className="block truncate text-xs text-muted">{detail}</span>
          </span>
        </Link>
      </li>
    )
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-fg">{o.title}</h1>
          <p className="text-sm text-muted">{o.subtitle}</p>
        </div>
        {isOwner && (
          <Link
            to={gymSettingsPath(orgId)}
            className="rounded-lg border border-line-strong px-3 py-1.5 text-sm font-semibold text-secondary hover:bg-raised"
          >
            {t.gymEnv.settings}
          </Link>
        )}
      </header>

      {error && mine && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {errorOf(error)}
        </div>
      )}

      {!summary && !(error && mine) && (
        <div className="flex justify-center py-12" aria-label={t.shell.loading}>
          <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
        </div>
      )}

      {summary && (
        <>
          <dl aria-label={o.statsLabel} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label={o.members} value={summary.members} />
            <Stat label={o.coaches} value={coaches} />
            <Stat label={o.workoutsThisWeek} value={summary.workoutsThisWeek} />
            <Stat label={o.activeThisWeek} value={`${summary.activeThisWeek} / ${summary.members}`} />
          </dl>

          {summary.members === 0 ? (
            <section className="rounded-2xl border border-line bg-surface px-4 py-8 text-center">
              <h2 className="text-base font-semibold text-fg">{o.noMembersTitle}</h2>
              <p className="mt-1 text-sm text-muted">{o.noMembersBody}</p>
              {isOwner && (
                <Link
                  to={gymInvitePath(orgId)}
                  className="mt-4 inline-block rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
                >
                  {o.inviteMembers}
                </Link>
              )}
            </section>
          ) : (
            <>
              <PendingFeedbackList
                items={pendingReviews}
                nameOf={nameOf}
                sessionPath={(memberId, sessionId) => gymSessionPath(orgId, memberId, sessionId)}
                now={now}
              />

              <div className="grid gap-6 lg:grid-cols-2">
                <section aria-labelledby="gym-quiet-title" className={card}>
                  <h2 id="gym-quiet-title" className="text-base font-semibold text-fg">
                    {o.quietTitle} {summary.quiet.length > 0 && <span className="text-sm font-medium text-warning">{summary.quiet.length}</span>}
                  </h2>
                  <p className="mb-3 text-xs text-muted">{o.quietSubtitle(GYM_QUIET_DAYS)}</p>
                  {summary.quiet.length === 0 ? (
                    <p className="text-sm text-muted">{o.noneQuiet(GYM_QUIET_DAYS)}</p>
                  ) : (
                    <ul className="divide-y divide-line/80">
                      {summary.quiet.map((a) =>
                        memberRow(
                          a,
                          a.lastWorkoutAt
                            ? o.lastWorkout(formatLastWorkout(a.lastWorkoutAt, now, language))
                            : o.noWorkoutsYet(formatLastWorkout(a.joinedAt, now, language)),
                          gymMemberPath(orgId, a.userId),
                        ),
                      )}
                    </ul>
                  )}
                </section>

                <section aria-labelledby="gym-recent-title" className={card}>
                  <h2 id="gym-recent-title" className="text-base font-semibold text-fg">
                    {o.recentTitle}
                  </h2>
                  <p className="mb-3 text-xs text-muted">{o.recentSubtitle}</p>
                  {summary.recent.length === 0 ? (
                    <p className="text-sm text-muted">{o.noRecent}</p>
                  ) : (
                    <ul className="divide-y divide-line/80">
                      {summary.recent.map((a) =>
                        memberRow(
                          a,
                          `${o.lastWorkout(formatLastWorkout(a.lastWorkoutAt, now, language))} · ${o.counts(a.workouts7d, a.workouts30d)}`,
                          gymMemberWorkoutsPath(orgId, a.userId),
                        ),
                      )}
                    </ul>
                  )}
                </section>
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}
