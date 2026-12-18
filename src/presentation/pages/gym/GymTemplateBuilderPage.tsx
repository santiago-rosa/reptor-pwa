import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { EmptyState } from '../../components/EmptyState'
import { RoutineBuilderForm } from '../../components/RoutineBuilderForm'
import { useGymTemplateStore } from '../../stores/gymTemplateStore'
import { useOrganizationStore } from '../../stores/organizationStore'
import { useAuthStore } from '../../stores/authStore'
import { useRoutineDraftStore, draftExercisesToInput } from '../../stores/routineDraftStore'
import { useErrorText, useT } from '../../i18n/useT'
import { gymTemplatesPath } from '../../utils/gymLinks'

/**
 * A gym template routine (P36.5b): create (`/gyms/:orgId/templates/routines/new[?planId=]`) or edit
 * (`…/routines/:routineId/edit`) with the shared builder. Any coach of the gym edits any of its
 * templates; only the owner deletes. The draft is scoped to the gym's library.
 */
export function GymTemplateBuilderPage() {
  const t = useT()
  const errorOf = useErrorText()
  const navigate = useNavigate()
  const { orgId = '', routineId } = useParams()
  const [searchParams] = useSearchParams()
  const isEdit = Boolean(routineId)
  const backTo = gymTemplatesPath(orgId)
  const scope = `gym-templates:${orgId}`
  const g = t.gymTemplates

  const myId = useAuthStore((s) => s.user?.id)
  const isOwner = useOrganizationStore((s) => s.memberships?.find((m) => m.organization.id === orgId)?.role === 'owner')
  const loadedOrg = useGymTemplateStore((s) => s.orgId)
  const plans = useGymTemplateStore((s) => s.plans)
  const routines = useGymTemplateStore((s) => s.routines)
  const loading = useGymTemplateStore((s) => s.loading)
  const loadError = useGymTemplateStore((s) => s.error)
  const createRoutine = useGymTemplateStore((s) => s.createRoutine)
  const updateRoutine = useGymTemplateStore((s) => s.updateRoutine)
  const deleteRoutine = useGymTemplateStore((s) => s.deleteRoutine)

  const draftRoutineId = useRoutineDraftStore((s) => s.routineId)
  const draftScope = useRoutineDraftStore((s) => s.scope)
  const name = useRoutineDraftStore((s) => s.name)
  const notes = useRoutineDraftStore((s) => s.notes)
  const planId = useRoutineDraftStore((s) => s.planId)
  const exercises = useRoutineDraftStore((s) => s.exercises)
  const loadFromRoutine = useRoutineDraftStore((s) => s.loadFromRoutine)
  const startNewDraft = useRoutineDraftStore((s) => s.startNewDraft)
  const resetDraft = useRoutineDraftStore((s) => s.reset)

  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const isCurrent = loadedOrg === orgId
  const existing = isEdit && isCurrent ? routines.find((r) => r.id === routineId) : undefined

  // Deep link or reload: load the gym's templates
  useEffect(() => {
    if (!isCurrent) void useGymTemplateStore.getState().fetch(orgId)
  }, [isCurrent, orgId])

  const initialPlanId = searchParams.get('planId')
  useEffect(() => {
    if (!isEdit) startNewDraft(scope, { planId: initialPlanId })
  }, [isEdit, scope, initialPlanId, startNewDraft])

  useEffect(() => {
    if (existing && (draftRoutineId !== existing.id || draftScope !== scope)) loadFromRoutine(existing, scope)
  }, [existing, draftRoutineId, draftScope, scope, loadFromRoutine])

  const draftReady = isEdit ? draftRoutineId === routineId && draftScope === scope : draftScope === scope
  const templatePlans = isCurrent ? plans : []
  const selectedPlanId = planId && templatePlans.some((p) => p.id === planId) ? planId : null

  const leave = () => {
    resetDraft()
    navigate(backTo)
  }

  const handleSave = async () => {
    if (!draftReady || !name.trim() || exercises.length === 0 || submitting) return
    setSubmitting(true)
    setErrorMessage(null)
    const payload = { name: name.trim(), planId: selectedPlanId, notes, exercises: draftExercisesToInput(exercises) }
    try {
      if (isEdit && routineId) await updateRoutine({ id: routineId, ...payload })
      else await createRoutine(payload)
      leave()
    } catch (err) {
      setErrorMessage(errorOf(err))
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
      setErrorMessage(errorOf(err))
      setSubmitting(false)
    }
  }

  const backLink = (
    <Link to={backTo} onClick={() => resetDraft()} className="text-sm text-muted hover:text-fg">
      ← {g.backToTemplates}
    </Link>
  )

  if (loadError && !isCurrent) {
    return (
      <div className="space-y-6">
        {backLink}
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {errorOf(loadError)}
        </div>
      </div>
    )
  }
  if (!isCurrent || (isEdit && !existing && loading)) {
    return (
      <div className="space-y-6">
        {backLink}
        <div className="flex justify-center py-12" aria-label={g.loading}>
          <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
        </div>
      </div>
    )
  }
  if (isEdit && !existing) {
    return (
      <div className="space-y-6">
        {backLink}
        <EmptyState title={t.templates.notFound} description={g.notFoundBody} />
      </div>
    )
  }

  const author = existing && existing.createdBy !== myId ? t.gymMember.byCoach(existing.createdByName || t.gym.roles.coach) : null

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {backLink}
      <RoutineBuilderForm
        title={isEdit ? g.builderEdit : g.builderNew}
        subtitle={
          <>
            {g.builderSubtitle}
            {author && <> · {author}</>}
          </>
        }
        plans={templatePlans}
        selectedPlanId={selectedPlanId}
        draftReady={draftReady}
        submitting={submitting}
        errorMessage={errorMessage}
        onCancel={leave}
        onSave={() => void handleSave()}
        deleteWarning={isEdit && isOwner ? g.deleteWarning(existing?.name ?? '') : undefined}
        onDelete={isEdit && isOwner ? () => void handleDelete() : undefined}
      />
    </div>
  )
}
