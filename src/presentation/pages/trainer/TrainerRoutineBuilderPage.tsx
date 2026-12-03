import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { EmptyState } from '../../components/EmptyState'
import { SelectedExerciseRow } from '../../components/SelectedExerciseRow'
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
  const setName = useRoutineDraftStore((s) => s.setName)
  const setPlanId = useRoutineDraftStore((s) => s.setPlanId)
  const updateExerciseSets = useRoutineDraftStore((s) => s.updateExerciseSets)
  const updateExerciseReps = useRoutineDraftStore((s) => s.updateExerciseReps)
  const removeExercise = useRoutineDraftStore((s) => s.removeExercise)
  const loadFromRoutine = useRoutineDraftStore((s) => s.loadFromRoutine)
  const startNewDraft = useRoutineDraftStore((s) => s.startNewDraft)
  const resetDraft = useRoutineDraftStore((s) => s.reset)

  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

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
      setConfirmingDelete(false)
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

      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-white">{isEdit ? 'Edit routine' : 'New routine'}</h1>
          <p className="truncate text-sm text-gray-400">
            For <span className="font-medium text-gray-200">{clientName}</span>
            {author && author.kind !== 'you' && <> · {author.kind === 'client' ? `Created by ${clientName}` : author.label}</>}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={leave}
            className="rounded-xl border border-gray-700 px-4 py-2 text-sm font-semibold text-gray-300 hover:bg-white/5 hover:text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saveDisabled}
            onClick={() => void handleSave()}
            className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting ? 'Saving…' : 'Save routine'}
          </button>
        </div>
      </header>

      {errorMessage && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {errorMessage}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="routine-name" className="text-xs font-medium text-gray-400">
            Routine name
          </label>
          <input
            id="routine-name"
            type="text"
            placeholder="e.g. Upper Body A"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-gray-800 bg-gray-900/80 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="routine-plan" className="text-xs font-medium text-gray-400">
            Plan (optional)
          </label>
          <select
            id="routine-plan"
            value={selectedPlanId ?? ''}
            onChange={(e) => setPlanId(e.target.value || null)}
            className="w-full rounded-xl border border-gray-800 bg-gray-900/80 px-4 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
          >
            <option value="">No plan (individual routine)</option>
            {clientPlans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400">Exercises ({exercises.length})</h2>
        {exercises.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-800 p-6 text-center text-sm text-gray-500">
            No exercises added yet.
          </div>
        ) : (
          <div className="space-y-3">
            {exercises.map((ex) => (
              <SelectedExerciseRow
                key={ex.exerciseId}
                exercise={ex}
                onUpdateSets={(sets) => updateExerciseSets(ex.exerciseId, sets)}
                onUpdateReps={(min, max) => updateExerciseReps(ex.exerciseId, min, max)}
                onRemove={() => removeExercise(ex.exerciseId)}
              />
            ))}
          </div>
        )}
        <button
          type="button"
          disabled={!draftReady}
          onClick={() => navigate('/exercises/pick?mode=routine')}
          className="w-full rounded-xl border border-dashed border-gray-700 bg-gray-900/40 py-3 text-sm font-semibold text-blue-400 transition hover:border-blue-500 hover:bg-gray-800/50 disabled:opacity-40"
        >
          + Add exercises
        </button>
      </section>

      {isEdit && (
        <div className="border-t border-gray-800 pt-6">
          {confirmingDelete ? (
            <div className="space-y-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4">
              <p className="text-sm text-red-200">
                Delete &quot;{existing?.name}&quot; from {clientName}&apos;s account? Their past workouts stay in their history.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleDelete()}
                  className="flex-1 rounded-xl bg-red-600 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50"
                >
                  Confirm delete
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmingDelete(false)}
                  className="flex-1 rounded-xl bg-white/10 py-2 text-sm font-semibold text-white hover:bg-white/20"
                >
                  Keep
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="w-full rounded-xl border border-red-500/30 py-2.5 text-sm font-semibold text-red-300 hover:bg-red-500/10"
            >
              Delete routine
            </button>
          )}
        </div>
      )}
    </div>
  )
}
