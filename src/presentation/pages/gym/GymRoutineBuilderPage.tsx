import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { EmptyState } from '../../components/EmptyState'
import { RoutineBuilderForm } from '../../components/RoutineBuilderForm'
import { useOrganizationStore } from '../../stores/organizationStore'
import { useGymMemberStore } from '../../stores/gymMemberStore'
import { useAuthStore } from '../../stores/authStore'
import { useRoutineDraftStore, draftExercisesToInput } from '../../stores/routineDraftStore'
import { useErrorText, useT } from '../../i18n/useT'
import { gymMemberPath } from '../../utils/gymLinks'

function Spinner({ label }: { label: string }) {
  return (
    <div className="flex justify-center py-12" aria-label={label}>
      <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
    </div>
  )
}

/**
 * A gym's staff create (`/gyms/:orgId/members/:memberId/routines/new[?planId=]`) or edit
 * (`…/routines/:routineId/edit`) a member's gym routine (P36.4b), with the same builder as Trainer
 * Mode. Any coach edits any gym routine and files it into any of the member's gym plans (the
 * shared pool); only the owner deletes. The draft is scoped to this gym and member.
 */
export function GymRoutineBuilderPage() {
  const t = useT()
  const errorOf = useErrorText()
  const navigate = useNavigate()
  const { orgId = '', memberId = '', routineId } = useParams()
  const [searchParams] = useSearchParams()
  const isEdit = Boolean(routineId)
  const backTo = gymMemberPath(orgId, memberId)
  const scope = `gym:${orgId}:${memberId}`
  const m = t.gymMember

  const myId = useAuthStore((s) => s.user?.id)
  const isOwner = useOrganizationStore((s) => s.memberships?.find((mb) => mb.organization.id === orgId)?.role === 'owner')
  const management = useOrganizationStore((s) => s.management)
  const loadedMember = useGymMemberStore((s) => s.memberId)
  const loadedOrg = useGymMemberStore((s) => s.orgId)
  const plans = useGymMemberStore((s) => s.plans)
  const routines = useGymMemberStore((s) => s.routines)
  const loading = useGymMemberStore((s) => s.loading)
  const loadError = useGymMemberStore((s) => s.error)
  const createRoutine = useGymMemberStore((s) => s.createRoutine)
  const updateRoutine = useGymMemberStore((s) => s.updateRoutine)
  const deleteRoutine = useGymMemberStore((s) => s.deleteRoutine)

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

  const people = management?.orgId === orgId ? management.people : null
  const member = people?.find((p) => p.userId === memberId && p.role === 'member')
  const isCurrent = loadedMember === memberId && loadedOrg === orgId
  const existing = isEdit && isCurrent ? routines.find((r) => r.id === routineId) : undefined

  // Deep link or reload: load the member's gym plans and routines
  useEffect(() => {
    if (member && !isCurrent) void useGymMemberStore.getState().load(orgId, memberId)
  }, [member, isCurrent, orgId, memberId])

  const initialPlanId = searchParams.get('planId')
  useEffect(() => {
    if (!isEdit) startNewDraft(scope, { planId: initialPlanId })
  }, [isEdit, scope, initialPlanId, startNewDraft])

  useEffect(() => {
    if (existing && (draftRoutineId !== existing.id || draftScope !== scope)) loadFromRoutine(existing, scope)
  }, [existing, draftRoutineId, draftScope, scope, loadFromRoutine])

  const draftReady = isEdit ? draftRoutineId === routineId && draftScope === scope : draftScope === scope
  const memberPlans = isCurrent ? plans : []
  const selectedPlanId = planId && memberPlans.some((p) => p.id === planId) ? planId : null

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
      ← {m.backToMembers}
    </Link>
  )

  if (!people) {
    return (
      <div className="space-y-6">
        {backLink}
        <Spinner label={m.loading} />
      </div>
    )
  }
  if (!member) {
    return (
      <div className="space-y-6">
        {backLink}
        <EmptyState title={t.clientDetail.notAvailable} description={m.notMember} />
      </div>
    )
  }

  const memberName = member.fullName?.trim() || member.email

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
        <Spinner label={m.loading} />
      </div>
    )
  }
  if (isEdit && !existing) {
    return (
      <div className="space-y-6">
        {backLink}
        <EmptyState title={t.builder.notFound} description={m.builderNotFoundBody(memberName)} />
      </div>
    )
  }

  const author = existing && existing.createdBy !== myId ? m.byCoach(existing.createdByName || t.gym.roles.coach) : null

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {backLink}
      <RoutineBuilderForm
        title={isEdit ? m.builderEdit : m.builderNew}
        subtitle={
          <>
            {m.builderFor}
            <span className="font-medium text-secondary">{memberName}</span>
            {author && <> · {author}</>}
          </>
        }
        plans={memberPlans}
        selectedPlanId={selectedPlanId}
        draftReady={draftReady}
        submitting={submitting}
        errorMessage={errorMessage}
        onCancel={leave}
        onSave={() => void handleSave()}
        deleteWarning={isEdit && isOwner ? m.builderDeleteWarning(existing?.name ?? '', memberName) : undefined}
        onDelete={isEdit && isOwner ? () => void handleDelete() : undefined}
      />
    </div>
  )
}
