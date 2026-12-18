import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import type { Plan } from '@/domain/entities/Plan'
import type { Routine } from '@/domain/entities/Routine'
import { useOrganizationStore } from '../../stores/organizationStore'
import { useGymMemberStore } from '../../stores/gymMemberStore'
import { useAuthStore } from '../../stores/authStore'
import { CreatePlanModal } from '../../components/CreatePlanModal'
import { EmptyState } from '../../components/EmptyState'
import { SessionSummaryCard } from '../../components/SessionSummaryCard'
import { ExerciseProgressView } from '../../components/ExerciseProgressView'
import { finishedSessions } from '../../utils/clientDetail'
import { formatDate } from '../../i18n/format'
import { useErrorText, useLanguage, useT } from '../../i18n/useT'
import { gymHome } from '../../utils/modeMemory'
import { gymEditRoutinePath, gymNewRoutinePath, gymSessionPath } from '../../utils/gymLinks'

const TABS = ['plans', 'workouts', 'progress'] as const
type Tab = (typeof TABS)[number]

const linkButton = 'rounded-lg px-2 py-1 text-xs font-semibold text-blue-400 hover:bg-blue-500/10'
const dangerButton = 'rounded-lg px-2 py-1 text-xs font-semibold text-red-400 hover:bg-red-500/10'

type PendingDelete = { kind: 'plan'; item: Plan } | { kind: 'routine'; item: Routine }

/**
 * `/gyms/:orgId/members/:memberId` (P36.4b, P36.6): one member's gym plans and routines (every coach
 * creates, edits and files them; only the owner deletes), their workouts (open one to leave
 * feedback) and their progress. The tab is in the URL (`?tab=`), so coming back from a workout
 * lands on Workouts.
 */
export function GymMemberDetailPage() {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const navigate = useNavigate()
  const { orgId = '', memberId = '' } = useParams()
  const myId = useAuthStore((s) => s.user?.id)
  const isOwner = useOrganizationStore((s) => s.memberships?.find((m) => m.organization.id === orgId)?.role === 'owner')
  const management = useOrganizationStore((s) => s.management)
  const loadedMember = useGymMemberStore((s) => s.memberId)
  const loadedOrg = useGymMemberStore((s) => s.orgId)
  const plans = useGymMemberStore((s) => s.plans)
  const routines = useGymMemberStore((s) => s.routines)
  const sessions = useGymMemberStore((s) => s.sessions)
  const loading = useGymMemberStore((s) => s.loading)
  const error = useGymMemberStore((s) => s.error)
  const [planModal, setPlanModal] = useState<Plan | null | undefined>(undefined)
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const tab: Tab = TABS.includes(tabParam as Tab) ? (tabParam as Tab) : 'plans'
  const done = useMemo(() => finishedSessions(sessions), [sessions])
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const m = t.gymMember

  const people = management?.orgId === orgId ? management.people : null
  const member = people?.find((p) => p.userId === memberId && p.role === 'member')

  useEffect(() => {
    if (member) void useGymMemberStore.getState().load(orgId, memberId)
  }, [member, orgId, memberId])

  const back = (
    <Link to={gymHome(orgId)} className="text-sm text-muted hover:text-fg">
      ← {m.backToMembers}
    </Link>
  )

  if (!people) {
    return (
      <div className="space-y-6">
        {back}
        <div className="flex justify-center py-12" aria-label={m.loading}>
          <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
        </div>
      </div>
    )
  }

  if (!member) {
    return (
      <div className="space-y-6">
        {back}
        <EmptyState title={t.clientDetail.notAvailable} description={m.notMember} />
      </div>
    )
  }

  const name = member.fullName?.trim() || member.email
  const isCurrent = loadedMember === memberId && loadedOrg === orgId
  const authorLabel = (item: Plan | Routine) =>
    item.createdBy === myId ? m.byYou : m.byCoach(item.createdByName || t.gym.roles.coach)

  const confirmDelete = async () => {
    if (!pendingDelete) return
    setDeleting(true)
    setDeleteError(null)
    try {
      const store = useGymMemberStore.getState()
      if (pendingDelete.kind === 'plan') await store.deletePlan(pendingDelete.item.id)
      else await store.deleteRoutine(pendingDelete.item.id)
      setPendingDelete(null)
    } catch (err) {
      setDeleteError(errorOf(err))
    } finally {
      setDeleting(false)
    }
  }

  const submitPlan = async (planName: string) => {
    const store = useGymMemberStore.getState()
    if (planModal) await store.renamePlan(planModal.id, planName)
    else await store.createPlan(planName)
    setPlanModal(undefined)
  }

  const renderRoutine = (routine: Routine, planAuthor?: string | null) => (
    <li key={routine.id} data-testid="gym-routine" className="flex items-center justify-between gap-3 rounded-xl bg-canvas/60 px-3 py-2">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-fg">{routine.name}</p>
        <p className="text-xs text-subtle">
          {t.units.exercises(routine.exercises.length)}
          {routine.createdBy !== planAuthor && ` · ${authorLabel(routine)}`}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Link to={gymEditRoutinePath(orgId, memberId, routine.id)} aria-label={m.editNamed(routine.name)} className={linkButton}>
          {t.common.edit}
        </Link>
        {isOwner && (
          <button type="button" aria-label={m.deleteNamed(routine.name)} onClick={() => setPendingDelete({ kind: 'routine', item: routine })} className={dangerButton}>
            {t.common.delete}
          </button>
        )}
      </div>
    </li>
  )

  const filed = new Set(plans.map((p) => p.id))
  const loose = routines.filter((r) => !r.planId || !filed.has(r.planId))

  return (
    <div className="space-y-6">
      {back}
      <header className="flex items-center gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-teal-500/20 text-xl font-bold text-teal-300">
          {name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold tracking-tight text-fg">{name}</h1>
          <p className="truncate text-sm text-muted">
            {member.fullName?.trim() ? `${member.email} · ` : ''}
            {t.gymManage.joined(formatDate(member.joinedAt, language))}
          </p>
        </div>
      </header>

      <div role="tablist" aria-label={m.tabsLabel} className="flex gap-1 rounded-xl border border-line bg-surface p-1">
        {TABS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setSearchParams(id === 'plans' ? {} : { tab: id }, { replace: true })}
            className={`flex-1 rounded-lg px-3 py-1.5 text-sm transition-colors ${tab === id ? 'bg-raised font-semibold text-fg' : 'text-muted hover:text-fg'}`}
          >
            {m.tabs[id]}
          </button>
        ))}
      </div>

      {tab === 'workouts' &&
        (!isCurrent ? (
          <div className="flex justify-center py-12" aria-label={m.loading}>
            <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
          </div>
        ) : done.length === 0 ? (
          <EmptyState title={t.clientDetail.noWorkouts} description={t.clientDetail.historyEmpty(name)} />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {done.map((s) => (
              <SessionSummaryCard key={s.id} session={s} onClick={() => navigate(gymSessionPath(orgId, memberId, s.id))} />
            ))}
          </div>
        ))}

      {tab === 'progress' && isCurrent && (
        <ExerciseProgressView
          key={memberId}
          sessions={done}
          selectPrompt={t.progress.selectPromptFor(name)}
          emptyState={<EmptyState title={t.clientDetail.progressEmptyTitle} description={t.clientDetail.progressEmpty(name)} />}
        />
      )}

      {tab === 'plans' && (
      <section aria-labelledby="gym-member-plans" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="gym-member-plans" className="text-lg font-semibold text-fg">
              {m.plansTitle}
            </h2>
            <p className="text-sm text-muted">{m.plansSubtitle}</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setPlanModal(null)} className="rounded-xl border border-line-strong px-3 py-2 text-sm font-semibold text-secondary hover:bg-tint/5">
              {m.newPlan}
            </button>
            <button type="button" onClick={() => navigate(gymNewRoutinePath(orgId, memberId))} className="rounded-xl bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-500">
              {m.newRoutine}
            </button>
          </div>
        </div>

        {error && isCurrent && (
          <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {errorOf(error)}
          </div>
        )}

        {!isCurrent || (loading && plans.length === 0 && routines.length === 0) ? (
          <div className="flex justify-center py-12" aria-label={m.loading}>
            <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
          </div>
        ) : plans.length === 0 && routines.length === 0 ? (
          <EmptyState title={m.noPlans} description={m.noPlansBody(name)} />
        ) : (
          <div className="space-y-6">
            {plans.length > 0 && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {plans.map((plan) => {
                  const planRoutines = routines.filter((r) => r.planId === plan.id)
                  return (
                    <section key={plan.id} data-testid="gym-plan" className="space-y-3 rounded-2xl border border-line bg-surface/60 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="truncate text-base font-semibold text-fg">{plan.name}</h3>
                        <span className="shrink-0 text-xs text-subtle">{authorLabel(plan)}</span>
                      </div>
                      <div className="-ml-2 flex flex-wrap gap-1">
                        <Link to={gymNewRoutinePath(orgId, memberId, plan.id)} aria-label={m.addRoutineTo(plan.name)} className={linkButton}>
                          {m.addRoutine}
                        </Link>
                        <button type="button" aria-label={m.renameNamed(plan.name)} onClick={() => setPlanModal(plan)} className={linkButton}>
                          {t.common.rename}
                        </button>
                        {isOwner && (
                          <button type="button" aria-label={m.deleteNamed(plan.name)} onClick={() => setPendingDelete({ kind: 'plan', item: plan })} className={dangerButton}>
                            {t.common.delete}
                          </button>
                        )}
                      </div>
                      {planRoutines.length === 0 ? (
                        <p className="text-xs text-subtle">{t.clientDetail.noRoutinesInPlan}</p>
                      ) : (
                        <ul className="space-y-2">{planRoutines.map((r) => renderRoutine(r, plan.createdBy))}</ul>
                      )}
                    </section>
                  )
                })}
              </div>
            )}
            {loose.length > 0 && (
              <section className="space-y-3">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-muted">{m.looseRoutines}</h3>
                <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">{loose.map((r) => renderRoutine(r))}</ul>
              </section>
            )}
          </div>
        )}
      </section>
      )}

      <CreatePlanModal isOpen={planModal !== undefined} planToEdit={planModal ?? null} onClose={() => setPlanModal(undefined)} onSubmit={submitPlan} />

      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => !deleting && setPendingDelete(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="gym-delete-title" onClick={(e) => e.stopPropagation()} className="w-full max-w-sm space-y-4 rounded-2xl border border-line bg-surface p-5">
            <h2 id="gym-delete-title" className="text-lg font-semibold text-fg">
              {pendingDelete.kind === 'plan' ? t.clientDetail.deletePlanTitle(pendingDelete.item.name) : t.clientDetail.deleteRoutineTitle(pendingDelete.item.name)}
            </h2>
            <p className="text-sm text-muted">{pendingDelete.kind === 'plan' ? m.deletePlanBody : m.deleteRoutineBody(name)}</p>
            {deleteError && (
              <p role="alert" className="text-sm text-red-400">
                {deleteError}
              </p>
            )}
            <div className="flex gap-2">
              <button type="button" disabled={deleting} onClick={() => void confirmDelete()} className="flex-1 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50">
                {deleting ? t.clientDetail.deleting : t.common.delete}
              </button>
              <button type="button" disabled={deleting} onClick={() => setPendingDelete(null)} className="flex-1 rounded-xl bg-tint/10 px-4 py-2 text-sm font-semibold text-fg hover:bg-tint/20">
                {t.common.cancel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
