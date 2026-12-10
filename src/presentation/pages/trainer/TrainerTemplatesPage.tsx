import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { Plan } from '@/domain/entities/Plan'
import type { Routine } from '@/domain/entities/Routine'
import { EmptyState } from '../../components/EmptyState'
import { CreatePlanModal } from '../../components/CreatePlanModal'
import { AssignToClientsModal, type TemplateRef } from '../../components/AssignToClientsModal'
import { ImportRoutineModal } from '../../components/ImportRoutineModal'
import { useExerciseStore } from '../../stores/exerciseStore'
import { usePickableExercises } from '../../hooks/usePickableExercises'
import type { PickScope } from '../../utils/pickableExercises'
import { useTemplateStore } from '../../stores/templateStore'
import { groupByPlan } from '../../utils/clientDetail'
import { editTemplateRoutinePath, newTemplateRoutinePath } from '../../utils/templates'
import { useErrorText, useT } from '../../i18n/useT'


type PendingDelete = { kind: 'plan'; item: Plan } | { kind: 'routine'; item: Routine }

const linkButton = 'rounded-lg px-2 py-1 text-xs font-medium text-gray-400 hover:bg-white/5 hover:text-white'
const dangerButton = 'rounded-lg px-2 py-1 text-xs font-medium text-red-400 hover:bg-red-500/10 hover:text-red-300'
const assignButton = 'rounded-lg px-2 py-1 text-xs font-semibold text-blue-400 hover:bg-blue-500/10 hover:text-blue-300'

/**
 * Trainer: reusable template plans and routines (P18.2). They live in the trainer's own
 * account but never show in their athlete library. "Assign" copies one to clients.
 */
const TEMPLATES_SCOPE: PickScope = { kind: 'templates' }

export function TrainerTemplatesPage() {
  const t = useT()
  const errorOf = useErrorText()
  const navigate = useNavigate()
  const plans = useTemplateStore((s) => s.plans)
  const routines = useTemplateStore((s) => s.routines)
  const loading = useTemplateStore((s) => s.loading)
  const error = useTemplateStore((s) => s.error)
  const hasFetched = useTemplateStore((s) => s.hasFetched)

  // undefined = closed, null = create, Plan = rename
  const [planModal, setPlanModal] = useState<Plan | null | undefined>(undefined)
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [assigning, setAssigning] = useState<TemplateRef | null>(null)
  const [importing, setImporting] = useState(false)
  // AI import only matches exercises templates may use (P23.2)
  const exercises = usePickableExercises(TEMPLATES_SCOPE)
  const exercisesLoading = useExerciseStore((s) => s.loading)

  useEffect(() => {
    void useTemplateStore.getState().fetchTemplates(true)
  }, [])

  const { groups, loose } = useMemo(() => groupByPlan(plans, routines), [plans, routines])

  const submitPlan = async (name: string) => {
    const store = useTemplateStore.getState()
    if (planModal) await store.renamePlan(planModal.id, name)
    else await store.createPlan(name)
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    setDeleting(true)
    setDeleteError(null)
    try {
      const store = useTemplateStore.getState()
      if (pendingDelete.kind === 'plan') await store.deletePlan(pendingDelete.item.id)
      else await store.deleteRoutine(pendingDelete.item.id)
      setPendingDelete(null)
    } catch (err) {
      setDeleteError(errorOf(err))
    } finally {
      setDeleting(false)
    }
  }

  const askDelete = (next: PendingDelete) => {
    setDeleteError(null)
    setPendingDelete(next)
  }

  const renderRoutine = (routine: Routine) => (
    <li key={routine.id} className="flex items-center justify-between gap-3 rounded-xl bg-gray-950/60 px-3 py-2">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-white">{routine.name}</p>
        <p className="text-xs text-gray-500">{t.units.exercises(routine.exercises.length)}</p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          aria-label={t.templates.assignNamed(routine.name)}
          onClick={() => setAssigning({ kind: 'routine', id: routine.id, name: routine.name })}
          className={assignButton}
        >
          {t.templates.assign}
        </button>
        <Link to={editTemplateRoutinePath(routine.id)} aria-label={t.clientDetail.editNamed(routine.name)} className={linkButton}>
          {t.common.edit}
        </Link>
        <button type="button" aria-label={t.clientDetail.deleteNamed(routine.name)} onClick={() => askDelete({ kind: 'routine', item: routine })} className={dangerButton}>
          {t.common.delete}
        </button>
      </div>
    </li>
  )

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">{t.templates.title}</h1>
          <p className="text-sm text-gray-400">{t.templates.subtitle}</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              void useExerciseStore.getState().fetchExercises()
              setImporting(true)
            }}
            className="rounded-xl border border-gray-700 px-3 py-2 text-sm font-semibold text-gray-200 hover:bg-white/5"
          >
            {t.clientDetail.importJson}
          </button>
          <button
            type="button"
            onClick={() => setPlanModal(null)}
            className="rounded-xl border border-gray-700 px-3 py-2 text-sm font-semibold text-gray-200 hover:bg-white/5"
          >
            {t.clientDetail.newPlan}
          </button>
          <button
            type="button"
            onClick={() => navigate(newTemplateRoutinePath())}
            className="rounded-xl bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-500"
          >
            {t.clientDetail.newRoutine}
          </button>
        </div>
      </header>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          <span>{errorOf(error)}</span>
          <button
            type="button"
            onClick={() => void useTemplateStore.getState().fetchTemplates(true)}
            className="shrink-0 rounded-lg bg-red-500/20 px-3 py-1 text-xs font-semibold text-red-200 hover:bg-red-500/30"
          >
            {t.common.retry}
          </button>
        </div>
      )}

      {!hasFetched && loading ? (
        <div className="flex justify-center py-12" aria-label={t.templates.loading}>
          <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
        </div>
      ) : hasFetched && groups.length === 0 && loose.length === 0 ? (
        <EmptyState
          title={t.templates.emptyTitle}
          description={t.templates.emptyBody}
          action={{ label: t.templates.createTemplateRoutine, onClick: () => navigate(newTemplateRoutinePath()) }}
        />
      ) : (
        <div className="space-y-6">
          {groups.length > 0 && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {groups.map(({ plan, routines: planRoutines }) => (
                <section key={plan.id} data-testid="template-plan" className="space-y-3 rounded-2xl border border-gray-800 bg-gray-900/60 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="truncate text-base font-semibold text-white">{plan.name}</h3>
                    <button
                      type="button"
                      aria-label={t.templates.assignNamed(plan.name)}
                      onClick={() => setAssigning({ kind: 'plan', id: plan.id, name: plan.name })}
                      className="shrink-0 rounded-lg bg-blue-600/15 px-3 py-1 text-xs font-semibold text-blue-300 hover:bg-blue-600/25"
                    >
                      {t.templates.assignPlan}
                    </button>
                  </div>
                  <div className="-ml-2 flex flex-wrap gap-1">
                    <Link to={newTemplateRoutinePath(plan.id)} aria-label={t.clientDetail.addRoutineTo(plan.name)} className={linkButton}>
                      {t.clientDetail.addRoutine}
                    </Link>
                    <button type="button" aria-label={t.clientDetail.renameNamed(plan.name)} onClick={() => setPlanModal(plan)} className={linkButton}>
                      {t.common.rename}
                    </button>
                    <button type="button" aria-label={t.clientDetail.deleteNamed(plan.name)} onClick={() => askDelete({ kind: 'plan', item: plan })} className={dangerButton}>
                      {t.common.delete}
                    </button>
                  </div>
                  {planRoutines.length === 0 ? (
                    <p className="text-xs text-gray-500">{t.clientDetail.noRoutinesInPlan}</p>
                  ) : (
                    <ul className="space-y-2">{planRoutines.map(renderRoutine)}</ul>
                  )}
                </section>
              ))}
            </div>
          )}
          {loose.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400">{t.clientDetail.loosRoutines}</h2>
              <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">{loose.map(renderRoutine)}</ul>
            </section>
          )}
        </div>
      )}

      <CreatePlanModal
        isOpen={planModal !== undefined}
        planToEdit={planModal ?? null}
        onClose={() => setPlanModal(undefined)}
        onSubmit={submitPlan}
      />

      <AssignToClientsModal template={assigning} onClose={() => setAssigning(null)} />

      <ImportRoutineModal
        isOpen={importing}
        exercises={exercises}
        exercisesLoading={exercisesLoading}
        onCreateExercise={(input) => useExerciseStore.getState().createExercise(input)}
        destination={t.templates.savedAsTemplates}
        onClose={() => setImporting(false)}
        onSaveRoutines={async (inputs) => {
          const store = useTemplateStore.getState()
          for (const input of inputs) await store.createRoutine(input)
        }}
      />

      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => !deleting && setPendingDelete(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-template-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-gray-800 bg-gray-900 p-5"
          >
            <h2 id="delete-template-title" className="text-lg font-semibold text-white">
              {t.templates.deleteTitle(pendingDelete.item.name)}
            </h2>
            <p className="text-sm text-gray-400">
              {pendingDelete.kind === 'plan'
                ? t.templates.deletePlanBody
                : t.templates.deleteRoutineBody}
            </p>
            {deleteError && (
              <p role="alert" className="text-sm text-red-400">
                {deleteError}
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => void confirmDelete()}
                className="flex-1 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50"
              >
                {deleting ? t.clientDetail.deleting : t.common.delete}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="flex-1 rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20"
              >
                {t.clientCard.keep}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
