import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { EmptyState } from '../../components/EmptyState'
import { RoutineBuilderForm } from '../../components/RoutineBuilderForm'
import { useTemplateStore } from '../../stores/templateStore'
import { useRoutineDraftStore } from '../../stores/routineDraftStore'
import { TEMPLATE_DRAFT_SCOPE, templatesPath } from '../../utils/templates'

function Spinner({ label }: { label: string }) {
  return (
    <div className="flex justify-center py-12" aria-label={label}>
      <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
    </div>
  )
}

/**
 * Trainer: create (`/trainer/templates/routines/new[?planId=]`) or edit
 * (`/trainer/templates/routines/:routineId/edit`) a template routine. The draft has its
 * own scope so it never mixes with the athlete's or a client's draft.
 */
export function TemplateRoutineBuilderPage() {
  const { routineId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const isEdit = Boolean(routineId)

  const plans = useTemplateStore((s) => s.plans)
  const routines = useTemplateStore((s) => s.routines)
  const hasFetched = useTemplateStore((s) => s.hasFetched)
  const loadError = useTemplateStore((s) => s.error)
  const createRoutine = useTemplateStore((s) => s.createRoutine)
  const updateRoutine = useTemplateStore((s) => s.updateRoutine)
  const deleteRoutine = useTemplateStore((s) => s.deleteRoutine)

  const draftRoutineId = useRoutineDraftStore((s) => s.routineId)
  const draftScope = useRoutineDraftStore((s) => s.scope)
  const name = useRoutineDraftStore((s) => s.name)
  const planId = useRoutineDraftStore((s) => s.planId)
  const exercises = useRoutineDraftStore((s) => s.exercises)
  const loadFromRoutine = useRoutineDraftStore((s) => s.loadFromRoutine)
  const startNewDraft = useRoutineDraftStore((s) => s.startNewDraft)
  const resetDraft = useRoutineDraftStore((s) => s.reset)

  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const existing = isEdit ? routines.find((r) => r.id === routineId) : undefined

  useEffect(() => {
    void useTemplateStore.getState().fetchTemplates()
  }, [])

  const initialPlanId = searchParams.get('planId')
  useEffect(() => {
    if (!isEdit) startNewDraft(TEMPLATE_DRAFT_SCOPE, { planId: initialPlanId })
  }, [isEdit, initialPlanId, startNewDraft])

  useEffect(() => {
    if (existing && (draftRoutineId !== existing.id || draftScope !== TEMPLATE_DRAFT_SCOPE)) {
      loadFromRoutine(existing, TEMPLATE_DRAFT_SCOPE)
    }
  }, [existing, draftRoutineId, draftScope, loadFromRoutine])

  const draftReady = isEdit
    ? draftRoutineId === routineId && draftScope === TEMPLATE_DRAFT_SCOPE
    : draftScope === TEMPLATE_DRAFT_SCOPE
  // Template routines can only be filed into template plans
  const selectedPlanId = planId && plans.some((p) => p.id === planId) ? planId : null

  const leave = () => {
    resetDraft()
    navigate(templatesPath)
  }

  const handleSave = async () => {
    setSubmitting(true)
    setErrorMessage(null)
    const payload = {
      name: name.trim(),
      planId: selectedPlanId,
      exercises: exercises.map((e, index) => ({
        exerciseId: e.exerciseId,
        orderIndex: index,
        sets: e.sets,
        repsMin: e.repsMin,
        repsMax: e.repsMax ?? null,
      })),
    }
    try {
      if (isEdit && routineId) await updateRoutine({ id: routineId, ...payload })
      else await createRoutine(payload)
      leave()
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save template')
      setSubmitting(false)
    }
  }

  const handleDelete = async () => {
    if (!routineId) return
    setSubmitting(true)
    setErrorMessage(null)
    try {
      await deleteRoutine(routineId)
      leave()
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to delete template')
      setSubmitting(false)
    }
  }

  const backLink = (
    <Link to={templatesPath} onClick={() => resetDraft()} className="text-sm text-gray-400 hover:text-white">
      ← Back to templates
    </Link>
  )

  if (!hasFetched) {
    return (
      <div className="space-y-6">
        {backLink}
        {loadError ? (
          <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {loadError}
          </div>
        ) : (
          <Spinner label="Loading templates" />
        )}
      </div>
    )
  }

  if (isEdit && !existing) {
    return (
      <div className="space-y-6">
        {backLink}
        <EmptyState title="Template not found" description="This template routine no longer exists." />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {backLink}
      <RoutineBuilderForm
        title={isEdit ? 'Edit template routine' : 'New template routine'}
        subtitle="Clients get their own copy when you assign it."
        plans={plans}
        selectedPlanId={selectedPlanId}
        draftReady={draftReady}
        submitting={submitting}
        errorMessage={errorMessage}
        onCancel={leave}
        onSave={() => void handleSave()}
        deleteWarning={isEdit ? `Delete the template "${existing?.name}"? Copies already assigned to clients stay.` : undefined}
        onDelete={isEdit ? () => void handleDelete() : undefined}
      />
    </div>
  )
}
