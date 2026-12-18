import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Plan } from '@/domain/entities/Plan'
import type { Routine } from '@/domain/entities/Routine'
import { EmptyState } from '../../components/EmptyState'
import { CreatePlanModal } from '../../components/CreatePlanModal'
import type { TemplateRef } from '../../components/AssignToClientsModal'
import { AssignToMembersModal } from '../../components/AssignToMembersModal'
import { useGymTemplateStore } from '../../stores/gymTemplateStore'
import { useOrganizationStore } from '../../stores/organizationStore'
import { useAuthStore } from '../../stores/authStore'
import { groupByPlan } from '../../utils/clientDetail'
import { gymEditTemplateRoutinePath, gymNewTemplateRoutinePath } from '../../utils/gymLinks'
import { useErrorText, useT } from '../../i18n/useT'

type PendingDelete = { kind: 'plan'; item: Plan } | { kind: 'routine'; item: Routine }

const linkButton = 'rounded-lg px-2 py-1 text-xs font-medium text-muted hover:bg-tint/5 hover:text-fg'
const dangerButton = 'rounded-lg px-2 py-1 text-xs font-medium text-red-400 hover:bg-red-500/10 hover:text-red-300'
const assignButton = 'rounded-lg px-2 py-1 text-xs font-semibold text-blue-400 hover:bg-blue-500/10 hover:text-blue-300'

/**
 * `/gyms/:orgId/templates` (P36.5b): the gym's own template library. Every coach builds, edits and
 * assigns them to members; only the owner deletes. Never mixed with a coach's personal templates.
 */
export function GymTemplatesPage() {
  const t = useT()
  const errorOf = useErrorText()
  const navigate = useNavigate()
  const { orgId = '' } = useParams()
  const myId = useAuthStore((s) => s.user?.id)
  const isOwner = useOrganizationStore((s) => s.memberships?.find((m) => m.organization.id === orgId)?.role === 'owner')
  const loadedOrg = useGymTemplateStore((s) => s.orgId)
  const plans = useGymTemplateStore((s) => s.plans)
  const routines = useGymTemplateStore((s) => s.routines)
  const loading = useGymTemplateStore((s) => s.loading)
  const error = useGymTemplateStore((s) => s.error)
  const [planModal, setPlanModal] = useState<Plan | null | undefined>(undefined)
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [assigning, setAssigning] = useState<TemplateRef | null>(null)
  const g = t.gymTemplates

  useEffect(() => {
    void useGymTemplateStore.getState().fetch(orgId)
  }, [orgId])

  const isCurrent = loadedOrg === orgId
  const { groups, loose } = useMemo(() => groupByPlan(plans, routines), [plans, routines])
  const by = (item: Plan | Routine) =>
    item.createdBy === myId ? t.gymMember.byYou : t.gymMember.byCoach(item.createdByName || t.gym.roles.coach)

  const submitPlan = async (name: string) => {
    const store = useGymTemplateStore.getState()
    if (planModal) await store.renamePlan(planModal.id, name)
    else await store.createPlan(name)
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    setDeleting(true)
    setDeleteError(null)
    try {
      const store = useGymTemplateStore.getState()
      if (pendingDelete.kind === 'plan') await store.deletePlan(pendingDelete.item.id)
      else await store.deleteRoutine(pendingDelete.item.id)
      setPendingDelete(null)
    } catch (err) {
      setDeleteError(errorOf(err))
    } finally {
      setDeleting(false)
    }
  }

  const renderRoutine = (routine: Routine) => (
    <li key={routine.id} data-testid="gym-template-routine" className="flex items-center justify-between gap-3 rounded-xl bg-canvas/60 px-3 py-2">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-fg">{routine.name}</p>
        <p className="text-xs text-subtle">
          {t.units.exercises(routine.exercises.length)} · {by(routine)}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <button type="button" aria-label={t.templates.assignNamed(routine.name)} onClick={() => setAssigning({ kind: 'routine', id: routine.id, name: routine.name })} className={assignButton}>
          {t.templates.assign}
        </button>
        <Link to={gymEditTemplateRoutinePath(orgId, routine.id)} aria-label={t.gymMember.editNamed(routine.name)} className={linkButton}>
          {t.common.edit}
        </Link>
        {isOwner && (
          <button type="button" aria-label={t.gymMember.deleteNamed(routine.name)} onClick={() => setPendingDelete({ kind: 'routine', item: routine })} className={dangerButton}>
            {t.common.delete}
          </button>
        )}
      </div>
    </li>
  )

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-fg">{g.title}</h1>
          <p className="text-sm text-muted">{g.subtitle}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setPlanModal(null)} className="rounded-xl border border-line-strong px-3 py-2 text-sm font-semibold text-secondary hover:bg-tint/5">
            {t.clientDetail.newPlan}
          </button>
          <button type="button" onClick={() => navigate(gymNewTemplateRoutinePath(orgId))} className="rounded-xl bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-500">
            {t.clientDetail.newRoutine}
          </button>
        </div>
      </header>

      {error && isCurrent && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          <span>{errorOf(error)}</span>
          <button type="button" onClick={() => void useGymTemplateStore.getState().fetch(orgId)} className="shrink-0 rounded-lg bg-red-500/20 px-3 py-1 text-xs font-semibold text-red-200 hover:bg-red-500/30">
            {t.common.retry}
          </button>
        </div>
      )}

      {!isCurrent || (loading && plans.length === 0 && routines.length === 0) ? (
        <div className="flex justify-center py-12" aria-label={g.loading}>
          <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
        </div>
      ) : groups.length === 0 && loose.length === 0 ? (
        !error && <EmptyState title={g.emptyTitle} description={g.emptyBody} action={{ label: g.createRoutine, onClick: () => navigate(gymNewTemplateRoutinePath(orgId)) }} />
      ) : (
        <div className="space-y-6">
          {groups.length > 0 && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {groups.map(({ plan, routines: planRoutines }) => (
                <section key={plan.id} data-testid="gym-template-plan" className="space-y-3 rounded-2xl border border-line bg-surface/60 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="truncate text-base font-semibold text-fg">{plan.name}</h2>
                    <span className="shrink-0 text-xs text-subtle">{by(plan)}</span>
                  </div>
                  <div className="-ml-2 flex flex-wrap gap-1">
                    <button type="button" aria-label={t.templates.assignNamed(plan.name)} onClick={() => setAssigning({ kind: 'plan', id: plan.id, name: plan.name })} className={assignButton}>
                      {t.templates.assignPlan}
                    </button>
                    <Link to={gymNewTemplateRoutinePath(orgId, plan.id)} aria-label={t.gymMember.addRoutineTo(plan.name)} className={linkButton}>
                      {t.gymMember.addRoutine}
                    </Link>
                    <button type="button" aria-label={t.gymMember.renameNamed(plan.name)} onClick={() => setPlanModal(plan)} className={linkButton}>
                      {t.common.rename}
                    </button>
                    {isOwner && (
                      <button type="button" aria-label={t.gymMember.deleteNamed(plan.name)} onClick={() => setPendingDelete({ kind: 'plan', item: plan })} className={dangerButton}>
                        {t.common.delete}
                      </button>
                    )}
                  </div>
                  {planRoutines.length === 0 ? (
                    <p className="text-xs text-subtle">{t.clientDetail.noRoutinesInPlan}</p>
                  ) : (
                    <ul className="space-y-2">{planRoutines.map(renderRoutine)}</ul>
                  )}
                </section>
              ))}
            </div>
          )}
          {loose.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">{t.gymMember.looseRoutines}</h2>
              <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">{loose.map(renderRoutine)}</ul>
            </section>
          )}
        </div>
      )}

      <CreatePlanModal isOpen={planModal !== undefined} planToEdit={planModal ?? null} onClose={() => setPlanModal(undefined)} onSubmit={submitPlan} />
      <AssignToMembersModal orgId={orgId} template={assigning} onClose={() => setAssigning(null)} />

      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => !deleting && setPendingDelete(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="gym-template-delete" onClick={(e) => e.stopPropagation()} className="w-full max-w-sm space-y-4 rounded-2xl border border-line bg-surface p-5">
            <h2 id="gym-template-delete" className="text-lg font-semibold text-fg">
              {t.templates.deleteTitle(pendingDelete.item.name)}
            </h2>
            <p className="text-sm text-muted">{pendingDelete.kind === 'plan' ? g.deletePlanBody : g.deleteRoutineBody}</p>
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
