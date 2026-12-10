import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { EmptyState } from '../../components/EmptyState'
import { RoutineBuilderForm } from '../../components/RoutineBuilderForm'
import { useAuthStore } from '../../stores/authStore'
import { useTrainerClientsStore } from '../../stores/trainerClientsStore'
import { useClientDetailStore } from '../../stores/clientDetailStore'
import { useRoutineDraftStore, draftExercisesToInput } from '../../stores/routineDraftStore'
import { clientDisplayName } from '../../utils/clientRoster'
import { authorOf, clientPlansPath, isAuthoredBy } from '../../utils/clientDetail'
import { useErrorText, useLanguage, useT } from '../../i18n/useT'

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
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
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
  const notes = useRoutineDraftStore((s) => s.notes)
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
      notes,
      exercises: draftExercisesToInput(exercises),
    }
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
    <Link to={backTo} onClick={() => resetDraft()} className="text-sm text-gray-400 hover:text-white">
      {t.trainerBuilder.backToClient}
    </Link>
  )

  if (!link) {
    return (
      <div className="space-y-6">
        <Link to="/trainer/clients" className="text-sm text-gray-400 hover:text-white">
          {t.trainerBuilder.backToClients}
        </Link>
        {!rosterFetched && !rosterError ? (
          <Spinner label={t.trainerBuilder.loadingClient} />
        ) : rosterError && !rosterFetched ? (
          <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {rosterError}
          </div>
        ) : (
          <EmptyState title={t.clientDetail.notAvailable} description={t.trainerBuilder.notAvailableBody} />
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
        <Spinner label={t.trainerBuilder.loadingRoutine} />
      </div>
    )
  }

  if (isEdit && !existing) {
    return (
      <div className="space-y-6">
        {backLink}
        <EmptyState title={t.builder.notFound} description={t.trainerBuilder.notFoundBody(clientName)} />
      </div>
    )
  }

  // Only the author edits a routine: client-made and co-coach routines are read-only (P18.4)
  if (existing && !isAuthoredBy(existing, trainerId)) {
    const owner = authorOf(existing, trainerId, language)
    const madeBy =
      owner.kind === 'client'
        ? t.trainerBuilder.madeByClient(clientName)
        : owner.kind === 'trainer'
          ? t.trainerBuilder.madeByTrainer(existing.createdByName ?? t.author.anotherTrainer)
          : t.trainerBuilder.notYours
    return (
      <div className="space-y-6">
        {backLink}
        <EmptyState title={t.trainerBuilder.readOnlyTitle} description={t.trainerBuilder.readOnlyBody(madeBy, existing.name)} />
      </div>
    )
  }

  const author = existing ? authorOf(existing, trainerId, language) : null

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {backLink}
      <RoutineBuilderForm
        title={isEdit ? t.trainerBuilder.editRoutine : t.trainerBuilder.newRoutine}
        subtitle={
          <>
            {t.trainerBuilder.forClient}<span className="font-medium text-gray-200">{clientName}</span>
            {author && author.kind !== 'you' && <> · {author.kind === 'client' ? t.trainerBuilder.createdBy(clientName) : author.label}</>}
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
          isEdit ? t.trainerBuilder.deleteWarning(existing?.name ?? '', clientName) : undefined
        }
        onDelete={isEdit ? () => void handleDelete() : undefined}
      />
    </div>
  )
}
