import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { EmptyState } from '../../components/EmptyState'
import { RoutineBuilderForm } from '../../components/RoutineBuilderForm'
import { useAuthStore } from '../../stores/authStore'
import { useTrainerClientsStore } from '../../stores/trainerClientsStore'
import { useClientDetailStore } from '../../stores/clientDetailStore'
import { useRoutineDraftStore } from '../../stores/routineDraftStore'
import { clientDisplayName } from '../../utils/clientRoster'
import { authorOf, clientPlansPath, isAuthoredBy } from '../../utils/clientDetail'

function Spinner({ label }: { label: string }) {
  return (
    <div className="flex justify-center py-12" aria-label={label}>
      <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
    </div>
  )
}

/**
 * Trainer: create (`/trainer/clients/:clientId/routines/new[?planId=]`) or edit
 * (`/trainer/clients/:clientId/routines/:routineId/edit`) a routine in a client's account.
 * The draft is scoped to the client so it never mixes with the trainer's own draft.
 */
export function TrainerRoutineBuilderPage() {
  const { clientId = '', routineId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const isEdit = Boolean(routineId)
  const backTo = clientPlansPath(clientId)

  const trainerId = useAuthStore((s) => s.user?.id)
  const clients = useTrainerClientsStore((s) => s.clients)
  const rosterFetched = useTrainerClientsStore((s) => s.hasFetched)
  const rosterError = useTrainerClientsStore((s) => s.error)

  const detailClientId = useClientDetailStore((s) => s.clientId)
  const plans = useClientDetailStore((s) => s.plans)
  const routines = useClientDetailStore((s) => s.routines)
  const detailLoading = useClientDetailStore((s) => s.loading)
  const detailError = useClientDetailStore((s) => s.error)
  const createRoutine = useClientDetailStore((s) => s.createRoutine)
  const updateRoutine = useClientDetailStore((s) => s.updateRoutine)
  const deleteRoutine = useClientDetailStore((s) => s.deleteRoutine)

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

  const link = clients.find((c) => c.clientId === clientId && c.status === 'active')
  const isCurrent = detailClientId === clientId
  // A coach can only file routines into plans they wrote (DB trigger enforces same author)
  const clientPlans = isCurrent ? plans.filter((p) => isAuthoredBy(p, trainerId)) : []
  const existing = isEdit && isCurrent ? routines.find((r) => r.id === routineId) : undefined

  useEffect(() => {
    if (!useTrainerClientsStore.getState().hasFetched) void useTrainerClientsStore.getState().fetchClients()
  }, [])

  // Deep link / reload: load this client's plans & routines if they aren't loaded yet
  const linkId = link?.id
  useEffect(() => {
    if (linkId && useClientDetailStore.getState().clientId !== clientId) {
      void useClientDetailStore.getState().loadClient(clientId)
    }
  }, [linkId, clientId])

  const initialPlanId = searchParams.get('planId')
  useEffect(() => {
    if (!isEdit) startNewDraft(clientId, { planId: initialPlanId })
  }, [isEdit, clientId, initialPlanId, startNewDraft])

  useEffect(() => {
    if (existing && (draftRoutineId !== existing.id || draftScope !== clientId)) loadFromRoutine(existing, clientId)
  }, [existing, draftRoutineId, draftScope, clientId, loadFromRoutine])

  const draftReady = isEdit ? draftRoutineId === routineId && draftScope === clientId : draftScope === clientId
  // Only offer (and save) this client's plans that this trainer wrote
  const selectedPlanId = planId && clientPlans.some((p) => p.id === planId) ? planId : null
  const saveDisabled = !draftReady || !name.trim() || exercises.length === 0 || submitting

  const leave = () => {
    resetDraft()
    navigate(backTo)
  }

  const handleSave = async () => {
    if (saveDisabled) return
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
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save routine')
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
      setErrorMessage(err instanceof Error ? err.message : 'Failed to delete routine')
      setSubmitting(false)
    }
  }

  const backLink = (
    <Link to={backTo} onClick={() => resetDraft()} className="text-sm text-gray-400 hover:text-white">
      ← Back to client
    </Link>
  )

  if (!link) {
    return (
      <div className="space-y-6">
        <Link to="/trainer/clients" className="text-sm text-gray-400 hover:text-white">
          ← Back to clients
        </Link>
        {!rosterFetched && !rosterError ? (
          <Spinner label="Loading client" />
        ) : rosterError && !rosterFetched ? (
          <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {rosterError}
          </div>
        ) : (
          <EmptyState title="Client not available" description="This athlete isn't one of your active clients." />
        )}
      </div>
    )
  }

  const clientName = clientDisplayName(link)

  if (detailError && !isCurrent) {
    return (
      <div className="space-y-6">
        {backLink}
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {detailError}
        </div>
      </div>
    )
  }

  if (!isCurrent || (isEdit && !existing && detailLoading)) {
    return (
      <div className="space-y-6">
        {backLink}
        <Spinner label="Loading routine" />
      </div>
    )
  }

  if (isEdit && !existing) {
    return (
      <div className="space-y-6">
        {backLink}
        <EmptyState title="Routine not found" description={`This routine is no longer in ${clientName}'s account.`} />
      </div>
    )
  }

  // Only the author edits a routine: client-made and co-coach routines are read-only (P18.4)
  if (existing && !isAuthoredBy(existing, trainerId)) {
    const owner = authorOf(existing, trainerId)
    const madeBy = owner.kind === 'client' ? `${clientName} created it` : owner.kind === 'trainer' ? `${owner.label.replace(/^By /, '')} created it` : 'You didn’t create it'
    return (
      <div className="space-y-6">
        {backLink}
        <EmptyState title="Read-only routine" description={`${madeBy}, so only they can edit "${existing.name}".`} />
      </div>
    )
  }

  const author = existing ? authorOf(existing, trainerId) : null

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {backLink}
      <RoutineBuilderForm
        title={isEdit ? 'Edit routine' : 'New routine'}
        subtitle={
          <>
            For <span className="font-medium text-gray-200">{clientName}</span>
            {author && author.kind !== 'you' && <> · {author.kind === 'client' ? `Created by ${clientName}` : author.label}</>}
          </>
        }
        plans={clientPlans}
        selectedPlanId={selectedPlanId}
        draftReady={draftReady}
        submitting={submitting}
        errorMessage={errorMessage}
        onCancel={leave}
        onSave={() => void handleSave()}
        deleteWarning={
          isEdit ? `Delete "${existing?.name}" from ${clientName}'s account? Their past workouts stay in their history.` : undefined
        }
        onDelete={isEdit ? () => void handleDelete() : undefined}
      />
    </div>
  )
}
