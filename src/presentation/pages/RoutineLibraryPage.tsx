import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useRoutineStore } from '../stores/routineStore'
import { usePlanStore } from '../stores/planStore'
import { useExerciseStore } from '../stores/exerciseStore'
import { usePickableExercises } from '../hooks/usePickableExercises'
import type { PickScope } from '../utils/pickableExercises'
import { useWorkoutSessionStore } from '../stores/workoutSessionStore'
import { RoutineCard } from '../components/RoutineCard'
import { PlanFolderCard } from '../components/PlanFolderCard'
import { RoutineContextMenu } from '../components/RoutineContextMenu'
import { CreatePlanModal } from '../components/CreatePlanModal'
import { AssignPlanModal } from '../components/AssignPlanModal'
import { ImportRoutineModal } from '../components/ImportRoutineModal'
import { EmptyState } from '../components/EmptyState'
import type { Routine } from '@/domain/entities/Routine'
import type { Plan } from '@/domain/entities/Plan'
import type { CreateRoutineInput } from '@/domain/repositories/IRoutineRepository'
import { PendingTrainerInvites } from '../components/PendingTrainerInvites'
import { listView } from '../utils/listView'
import { isAssignedByCoach } from '../utils/trainerFormat'
import { useErrorText, useT } from '../i18n/useT'

const OWN_SCOPE: PickScope = { kind: 'own' }

export function RoutineLibraryPage() {
  const t = useT()
  const errorOf = useErrorText()
  const navigate = useNavigate()
  const [selectedRoutineForMenu, setSelectedRoutineForMenu] = useState<Routine | null>(null)
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false)
  const [planToEdit, setPlanToEdit] = useState<Plan | null>(null)
  const [planToDelete, setPlanToDelete] = useState<Plan | null>(null)
  const [routineForAssign, setRoutineForAssign] = useState<Routine | null>(null)
  const [isImportModalOpen, setIsImportModalOpen] = useState(false)

  const routines = useRoutineStore((s) => s.routines)
  const routinesLoading = useRoutineStore((s) => s.loading)
  const routinesError = useRoutineStore((s) => s.error)
  const fetchRoutines = useRoutineStore((s) => s.fetchRoutines)
  const revalidateRoutines = useRoutineStore((s) => s.revalidate)
  const routinesHydrated = useRoutineStore((s) => s._hasHydrated)
  const routinesFetchedAt = useRoutineStore((s) => s.lastFetchedAt)
  const createRoutine = useRoutineStore((s) => s.createRoutine)
  const deleteRoutine = useRoutineStore((s) => s.deleteRoutine)
  const removeFromPlan = useRoutineStore((s) => s.removeFromPlan)
  const assignRoutineToPlan = useRoutineStore((s) => s.assignRoutineToPlan)

  const plans = usePlanStore((s) => s.plans)
  const plansLoading = usePlanStore((s) => s.loading)
  const fetchPlans = usePlanStore((s) => s.fetchPlans)
  const revalidatePlans = usePlanStore((s) => s.revalidate)
  const plansHydrated = usePlanStore((s) => s._hasHydrated)
  const plansFetchedAt = usePlanStore((s) => s.lastFetchedAt)
  const plansError = usePlanStore((s) => s.error)
  const createPlan = usePlanStore((s) => s.createPlan)
  const renamePlan = usePlanStore((s) => s.renamePlan)
  const deletePlan = usePlanStore((s) => s.deletePlan)

  // AI import only matches exercises this library may use (P23.2)
  const exercises = usePickableExercises(OWN_SCOPE)
  const exercisesLoading = useExerciseStore((s) => s.loading)
  const fetchExercises = useExerciseStore((s) => s.fetchExercises)

  const startFromRoutine = useWorkoutSessionStore((s) => s.startFromRoutine)
  const startEmpty = useWorkoutSessionStore((s) => s.startEmpty)

  // Cached routines and plans show at once; refetch quietly when stale. Coach changes also
  // arrive on focus/reconnect (useBackgroundRefresh) and within STALE_AFTER_MS (P22.2).
  useEffect(() => {
    void revalidateRoutines()
    void revalidatePlans()
  }, [revalidateRoutines, revalidatePlans])

  const handleStartRoutine = (routine: Routine) => {
    startFromRoutine(routine)
    navigate('/session')
  }

  const handleStartQuickWorkout = () => {
    startEmpty()
    navigate('/session')
  }

  const handleEditRoutine = (routine: Routine) => {
    setSelectedRoutineForMenu(null)
    navigate(`/routines/${routine.id}/edit`)
  }

  const handleDeleteRoutine = async (routine: Routine) => {
    await deleteRoutine(routine.id)
    setSelectedRoutineForMenu(null)
  }

  const handleRemoveFromPlan = async (routine: Routine) => {
    await removeFromPlan(routine.id)
    setSelectedRoutineForMenu(null)
  }

  const handlePlanSubmit = async (name: string) => {
    if (planToEdit) {
      await renamePlan(planToEdit.id, name)
    } else {
      await createPlan(name)
    }
  }

  const handleDeletePlanConfirm = async () => {
    if (!planToDelete) return
    const id = planToDelete.id
    setPlanToDelete(null)
    await deletePlan(id)
  }

  // One view for the page: hidden until both caches load, loading only while both are empty
  const view = listView({
    hydrated: routinesHydrated && plansHydrated,
    loading: routinesLoading || plansLoading,
    lastFetchedAt: routinesFetchedAt == null || plansFetchedAt == null ? null : Math.min(routinesFetchedAt, plansFetchedAt),
    error: routinesError ?? plansError,
    count: routines.length + plans.length,
  })
  // A routine whose plan isn't visible (e.g. an ex-coach's plan) must not vanish
  const planIds = new Set(plans.map((p) => p.id))
  const looseRoutines = routines.filter((r) => !r.planId || !planIds.has(r.planId))
  // The athlete can only file their routines into plans they wrote
  const ownPlans = plans.filter((p) => !isAssignedByCoach(p))
  const hasNoItems = plans.length === 0 && routines.length === 0

  return (
    <div className="space-y-6">
      <PendingTrainerInvites />
      {/* Header */}
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">{t.library.title}</h1>
          <p className="text-sm text-gray-400">{t.library.subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              fetchExercises()
              setIsImportModalOpen(true)
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-800 bg-gray-900 px-3 py-2 text-xs font-medium text-gray-300 hover:bg-gray-800 hover:text-white transition"
          >
            <svg className="h-4 w-4 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            {t.library.import}
          </button>
          <button
            type="button"
            onClick={() => {
              setPlanToEdit(null)
              setIsPlanModalOpen(true)
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-800 bg-gray-900 px-3 py-2 text-xs font-medium text-gray-300 hover:bg-gray-800 hover:text-white transition"
          >
            <svg className="h-4 w-4 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
            </svg>
            {t.library.addPlan}
          </button>
          <button
            type="button"
            onClick={() => navigate('/routines/new')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-500 active:scale-95"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
            </svg>
            {t.library.new}
          </button>
        </div>
      </header>

      {/* Quick Start Free Workout Button */}
      <div className="rounded-xl border border-gray-800 bg-gray-900/60 p-3.5 flex items-center justify-between">
        <div>
          <h4 className="text-sm font-semibold text-white">{t.library.quickStart}</h4>
          <p className="text-xs text-gray-400">{t.library.quickStartBody}</p>
        </div>
        <button
          type="button"
          onClick={handleStartQuickWorkout}
          className="rounded-lg bg-gray-800 px-3 py-1.5 text-xs font-medium text-blue-400 hover:bg-gray-700 hover:text-white transition"
        >
          {t.library.startEmpty}
        </button>
      </div>

      {/* Error state */}
      {routinesError && (
        <div className="rounded-xl border border-red-900/50 bg-red-950/40 p-4 text-sm text-red-300 flex items-center justify-between">
          <span>{errorOf(routinesError)}</span>
          <button
            type="button"
            onClick={() => {
              fetchRoutines(true)
              fetchPlans(true)
            }}
            className="text-xs underline hover:text-white"
          >
            {t.common.retry}
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {view === 'hidden' ? null : view === 'loading' ? (
        <div className="space-y-3">
          <div className="h-24 animate-pulse rounded-xl bg-gray-900/80 border border-gray-800" />
          <div className="h-24 animate-pulse rounded-xl bg-gray-900/80 border border-gray-800" />
        </div>
      ) : hasNoItems ? (
        <EmptyState
          title={t.library.emptyTitle}
          description={t.library.emptyBody}
          action={{
            label: t.library.createRoutine,
            onClick: () => navigate('/routines/new'),
          }}
        />
      ) : (
        <div className="space-y-6">
          {/* Plans Section (rendered first) */}
          {plans.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                  {t.library.plans}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setPlanToEdit(null)
                    setIsPlanModalOpen(true)
                  }}
                  className="text-xs font-medium text-blue-400 hover:text-blue-300 transition"
                >
                  {t.library.newPlan}
                </button>
              </div>
              <div className="space-y-3">
                {plans.map((plan) => (
                  <PlanFolderCard
                    key={plan.id}
                    plan={plan}
                    routines={routines.filter((r) => r.planId === plan.id)}
                    onStartRoutine={handleStartRoutine}
                    onMenuClick={(routine) => setSelectedRoutineForMenu(routine)}
                    onRenamePlan={(p) => {
                      setPlanToEdit(p)
                      setIsPlanModalOpen(true)
                    }}
                    onDeletePlan={(p) => setPlanToDelete(p)}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Loose Routines Section (rendered second) */}
          {looseRoutines.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                {plans.length > 0 ? t.library.individualRoutines : t.library.myRoutines}
              </h2>
              <div className="space-y-3">
                {looseRoutines.map((routine) => (
                  <RoutineCard
                    key={routine.id}
                    routine={routine}
                    onStart={handleStartRoutine}
                    onMenuClick={(routine) => setSelectedRoutineForMenu(routine)}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Routine Context Menu Modal */}
      <RoutineContextMenu
        routine={selectedRoutineForMenu}
        isOpen={selectedRoutineForMenu !== null}
        onClose={() => setSelectedRoutineForMenu(null)}
        onEdit={handleEditRoutine}
        onDelete={handleDeleteRoutine}
        onMoveToPlan={(routine) => {
          setSelectedRoutineForMenu(null)
          setRoutineForAssign(routine)
        }}
        onRemoveFromPlan={handleRemoveFromPlan}
      />

      {/* Create / Rename Plan Modal */}
      <CreatePlanModal
        isOpen={isPlanModalOpen}
        planToEdit={planToEdit}
        onClose={() => {
          setIsPlanModalOpen(false)
          setPlanToEdit(null)
        }}
        onSubmit={handlePlanSubmit}
      />

      {/* Assign Routine to Plan Modal */}
      <AssignPlanModal
        isOpen={routineForAssign !== null}
        routine={routineForAssign}
        plans={ownPlans}
        onClose={() => setRoutineForAssign(null)}
        onAssign={async (routineId, planId) => {
          await assignRoutineToPlan(routineId, planId)
        }}
        onRemoveFromPlan={async (routineId) => {
          await removeFromPlan(routineId)
        }}
        onCreateNewPlan={() => {
          setPlanToEdit(null)
          setIsPlanModalOpen(true)
        }}
      />

      {/* Import Routine JSON Modal */}
      <ImportRoutineModal
        isOpen={isImportModalOpen}
        exercises={exercises}
        exercisesLoading={exercisesLoading}
        onCreateExercise={(input) => useExerciseStore.getState().createExercise(input)}
        onClose={() => setIsImportModalOpen(false)}
        onSaveRoutines={async (inputs: CreateRoutineInput[]) => {
          for (const input of inputs) {
            await createRoutine(input)
          }
        }}
        onSaveAndStartRoutine={async (input: CreateRoutineInput) => {
          const created = await createRoutine(input)
          startFromRoutine(created)
          navigate('/session')
        }}
      />

      {/* Delete Plan Confirmation Modal */}
      {planToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-gray-800 bg-gray-900 p-5 shadow-xl space-y-3">
            <h3 className="text-base font-semibold text-white">{t.library.deletePlanTitle}</h3>
            <p className="text-xs text-gray-300">
              {t.library.deletePlanBody(planToDelete.name)}
            </p>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPlanToDelete(null)}
                className="flex-1 rounded-xl bg-gray-800 py-2.5 text-xs font-medium text-gray-300 hover:bg-gray-700 hover:text-white transition"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={handleDeletePlanConfirm}
                className="flex-1 rounded-xl bg-red-600 py-2.5 text-xs font-semibold text-white hover:bg-red-500 transition"
              >
                {t.common.delete}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
