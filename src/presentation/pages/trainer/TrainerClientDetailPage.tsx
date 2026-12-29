import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import type { Plan } from '@/domain/entities/Plan'
import type { Routine } from '@/domain/entities/Routine'
import { StatusExportSheet } from '../../components/StatusExportSheet'
import { EmptyState } from '../../components/EmptyState'
import { CreatePlanModal } from '../../components/CreatePlanModal'
import { AssignTemplateModal } from '../../components/AssignTemplateModal'
import { ImportRoutineModal } from '../../components/ImportRoutineModal'
import { useExerciseStore } from '../../stores/exerciseStore'
import { usePickableExercises } from '../../hooks/usePickableExercises'
import type { PickScope } from '../../utils/pickableExercises'
import { SessionSummaryCard } from '../../components/SessionSummaryCard'
import { ExerciseProgressView } from '../../components/ExerciseProgressView'
import { ClientFeePanel } from '../../components/ClientPayments'
import { ClientChargesList } from '../../components/ClientCharges'
import { usePaymentStore } from '../../stores/paymentStore'
import { useAuthStore } from '../../stores/authStore'
import { useTrainerClientsStore } from '../../stores/trainerClientsStore'
import { useClientDetailStore } from '../../stores/clientDetailStore'
import { clientDisplayName, formatLastWorkout, formatVolume, formatWorkoutCount } from '../../utils/clientRoster'
import {
  clientDetailTabs,
  authorOf,
  clientEditRoutinePath,
  clientNewRoutinePath,
  clientSessionPath,
  countWorkoutsSince,
  volumeSince,
  finishedSessions,
  groupByPlan,
  isAuthoredBy,
  isClientDetailTab,
  type AuthorKind,
  type ClientDetailTab,
} from '../../utils/clientDetail'
import { useErrorText, useLanguage, useT } from '../../i18n/useT'
import { formatDate } from '../../i18n/format'

const BADGE_STYLES: Record<AuthorKind, string> = {
  you: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
  client: 'bg-raised text-tertiary border-line-strong',
  unknown: 'bg-raised text-subtle border-line-strong',
}

function AuthorBadge({ kind, label }: { kind: AuthorKind; label: string }) {
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${BADGE_STYLES[kind]}`}>
      {label}
    </span>
  )
}

function Spinner({ label }: { label: string }) {
  return (
    <div className="flex justify-center py-12" aria-label={label}>
      <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
    </div>
  )
}

/** The client's fee (P42.1) and charges (P42.2). Loads the coach's payments once; the form starts from them. */
function ClientPaymentsTab({ clientId, archived }: { clientId: string; archived: boolean }) {
  const t = useT()
  const errorOf = useErrorText()
  const loaded = usePaymentStore((s) => s.loaded)
  const error = usePaymentStore((s) => s.error)

  useEffect(() => {
    if (!usePaymentStore.getState().loaded) void usePaymentStore.getState().fetch()
  }, [])

  if (error && !loaded) {
    return (
      <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
        <span>{errorOf(error)}</span>
        <button
          type="button"
          onClick={() => void usePaymentStore.getState().fetch()}
          className="shrink-0 rounded-lg bg-red-500/20 px-3 py-1 text-xs font-semibold text-red-200 hover:bg-red-500/30"
        >
          {t.common.retry}
        </button>
      </div>
    )
  }
  if (!loaded) return <Spinner label={t.payments.loading} />
  return (
    <div className="space-y-6">
      <ClientFeePanel key={clientId} clientId={clientId} archived={archived} />
      <ClientChargesList clientId={clientId} archived={archived} />
    </div>
  )
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface/60 p-4">
      <dt className="text-[11px] uppercase tracking-wider text-subtle">{label}</dt>
      <dd className="mt-1 text-lg font-bold text-fg">{value}</dd>
    </div>
  )
}

const NONE: never[] = []

type PendingDelete = { kind: 'plan'; item: Plan } | { kind: 'routine'; item: Routine }

const linkButton = 'rounded-lg px-2 py-1 text-xs font-medium text-muted hover:bg-tint/5 hover:text-fg'
const dangerButton = 'rounded-lg px-2 py-1 text-xs font-medium text-red-400 hover:bg-red-500/10 hover:text-red-300'

export function TrainerClientDetailPage() {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const { clientId = '' } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const tab: ClientDetailTab = isClientDetailTab(tabParam) ? tabParam : 'overview'

  const trainerId = useAuthStore((s) => s.user?.id)
  const clients = useTrainerClientsStore((s) => s.clients)
  const rosterFetched = useTrainerClientsStore((s) => s.hasFetched)
  const rosterError = useTrainerClientsStore((s) => s.error)
  const stats = useTrainerClientsStore((s) => s.stats[clientId])
  const archiveLink = useTrainerClientsStore((s) => s.archiveLink)

  const detailClientId = useClientDetailStore((s) => s.clientId)
  const plans = useClientDetailStore((s) => s.plans)
  const routines = useClientDetailStore((s) => s.routines)
  const sessions = useClientDetailStore((s) => s.sessions)
  const loading = useClientDetailStore((s) => s.loading)
  const error = useClientDetailStore((s) => s.error)

  const [confirmingUnlink, setConfirmingUnlink] = useState(false)
  const [unlinking, setUnlinking] = useState(false)
  const [unlinkError, setUnlinkError] = useState<string | null>(null)
  // Plan modal: undefined = closed, null = create, Plan = rename
  const [planModal, setPlanModal] = useState<Plan | null | undefined>(undefined)
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [assigningTemplate, setAssigningTemplate] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [importing, setImporting] = useState(false)
  // AI import only matches exercises this client's routines may use (P23.2)
  const pickScope = useMemo<PickScope>(() => ({ kind: 'client', clientId }), [clientId])
  const exercises = usePickableExercises(pickScope)
  const exercisesLoading = useExerciseStore((s) => s.loading)

  // Active link: full workspace. Archived link: read-only history up to the unlink date,
  // plus the trainer's own plans (delete only) — ADR 14/15.
  const link =
    clients.find((c) => c.clientId === clientId && c.status === 'active') ??
    clients.find((c) => c.clientId === clientId && c.status === 'archived')
  const isArchived = link?.status === 'archived'

  // Refresh the roster so the link status is current (e.g. the client just disconnected)
  useEffect(() => {
    void useTrainerClientsStore.getState().fetchClients(true)
  }, [])

  // Reload when the link changes, including active ↔ archived (RLS shows different data)
  const linkKey = link ? `${link.id}:${link.status}` : null
  useEffect(() => {
    if (linkKey) void useClientDetailStore.getState().loadClient(clientId)
  }, [linkKey, clientId])

  // Only show data that belongs to this client
  const isCurrent = detailClientId === clientId
  const clientPlans = isCurrent ? plans : NONE
  const clientRoutines = isCurrent ? routines : NONE
  const done = useMemo(() => (isCurrent ? finishedSessions(sessions) : NONE), [isCurrent, sessions])
  const { groups, loose } = useMemo(() => groupByPlan(clientPlans, clientRoutines), [clientPlans, clientRoutines])

  const selectTab = (next: ClientDetailTab) =>
    setSearchParams(next === 'overview' ? {} : { tab: next }, { replace: true })

  const unlink = async () => {
    if (!link) return
    setUnlinking(true)
    setUnlinkError(null)
    try {
      await archiveLink(link.id)
      useClientDetailStore.getState().reset()
      navigate('/trainer/clients', { replace: true })
    } catch (err) {
      setUnlinkError(errorOf(err))
      setUnlinking(false)
    }
  }

  const submitPlan = async (planName: string) => {
    const store = useClientDetailStore.getState()
    if (planModal) {
      await store.renamePlan(planModal.id, planName)
    } else {
      await store.createPlan(planName)
      selectTab('plans')
    }
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    setDeleting(true)
    setDeleteError(null)
    try {
      const store = useClientDetailStore.getState()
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

  const backLink = (
    <Link to="/trainer/clients" className="text-sm text-muted hover:text-fg">
      {t.clientDetail.backToClients}
    </Link>
  )

  if (!link) {
    return (
      <div className="space-y-6">
        {backLink}
        {!rosterFetched && !rosterError ? (
          <Spinner label={t.clientDetail.loadingClient} />
        ) : rosterError && !rosterFetched ? (
          <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {errorOf(rosterError)}
          </div>
        ) : (
          <EmptyState
            title={t.clientDetail.notAvailable}
            description={t.clientDetail.notAvailableBody}
          />
        )}
      </div>
    )
  }

  const name = clientDisplayName(link, language)
  const lastWorkoutAt = isCurrent && done[0] ? done[0].startedAt : stats?.lastWorkoutAt
  const hasData = done.length > 0 || clientPlans.length > 0 || clientRoutines.length > 0
  // Not loaded yet for this client, or loading with nothing to show
  const showSpinner = (!isCurrent && !error) || (loading && !hasData)

  const endedOn = link.endedAt ? formatDate(link.endedAt, language) : null

  const renderRoutine = (routine: Routine, parentAuthor?: string | null) => {
    const author = authorOf(routine, trainerId, language)
    // Only the author manages a routine; after unlink, only deleting is left
    const mine = isAuthoredBy(routine, trainerId)
    return (
      <li key={routine.id} className="flex items-center justify-between gap-3 rounded-xl bg-canvas/60 px-3 py-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-fg">{routine.name}</p>
          <p className="text-xs text-subtle">{t.units.exercises(routine.exercises.length)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {/* Inside a plan, only badge routines whose author differs from the plan's */}
          {routine.createdBy !== parentAuthor && <AuthorBadge {...author} />}
          {mine && !isArchived && (
            <Link to={clientEditRoutinePath(clientId, routine.id)} aria-label={t.clientDetail.editNamed(routine.name)} className={linkButton}>
              {t.common.edit}
            </Link>
          )}
          {mine && (
            <button type="button" aria-label={t.clientDetail.deleteNamed(routine.name)} onClick={() => askDelete({ kind: 'routine', item: routine })} className={dangerButton}>
              {t.common.delete}
            </button>
          )}
        </div>
      </li>
    )
  }

  return (
    <div className="space-y-6">
      {backLink}

      <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4 min-w-0">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-blue-600/20 text-xl font-bold text-blue-300">
            {name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-bold tracking-tight text-fg">{name}</h1>
            {link.clientName && link.clientEmail && <p className="truncate text-sm text-muted">{link.clientEmail}</p>}
            <span className="mt-1 inline-flex rounded-full border border-line-strong bg-surface px-2.5 py-0.5 text-xs text-tertiary">
              {t.clientDetail.lastWorkout(formatLastWorkout(lastWorkoutAt, undefined, language))}
            </span>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setExporting(true)}
            className="rounded-xl border border-line-strong px-4 py-2 text-sm font-semibold text-secondary hover:bg-tint/5"
          >
            {t.statusExport.button}
          </button>
          {!isArchived && (
            <button
              type="button"
              onClick={() => setConfirmingUnlink(true)}
              className="rounded-xl border border-line-strong px-4 py-2 text-sm font-semibold text-tertiary hover:border-red-500/50 hover:bg-red-500/10 hover:text-red-300"
            >
              {t.clientDetail.unlinkClient}
            </button>
          )}
        </div>
      </header>

      {exporting && (
        <StatusExportSheet
          clientLabel={name}
          athleteName={link.clientName}
          plans={clientPlans}
          routines={clientRoutines}
          sessions={done}
          ready={isCurrent && !loading && !error}
          error={error}
          onRetry={() => void useClientDetailStore.getState().loadClient(clientId)}
          onClose={() => setExporting(false)}
        />
      )}

      {isArchived && (
        <div role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-warning-strong">
          {t.clientDetail.archivedNotice(endedOn)}
        </div>
      )}

      <div role="tablist" aria-label={t.clientDetail.sections} className="flex gap-1 overflow-x-auto rounded-xl bg-surface p-1">
        {clientDetailTabs(language).map((tabItem) => (
          <button
            key={tabItem.id}
            type="button"
            role="tab"
            aria-selected={tab === tabItem.id}
            onClick={() => selectTab(tabItem.id)}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-sm transition-colors ${
              tab === tabItem.id ? 'bg-raised font-semibold text-fg' : 'text-muted hover:text-fg'
            }`}
          >
            {tabItem.label}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          <span>{errorOf(error)}</span>
          <button
            type="button"
            onClick={() => void useClientDetailStore.getState().loadClient(clientId)}
            className="shrink-0 rounded-lg bg-red-500/20 px-3 py-1 text-xs font-semibold text-red-200 hover:bg-red-500/30"
          >
            {t.common.retry}
          </button>
        </div>
      )}

      {showSpinner ? (
        <Spinner label={t.clientDetail.loadingData} />
      ) : (
        <div role="tabpanel" aria-label={t.clientDetailTabs[tab]}>
          {tab === 'overview' && (
            <div className="space-y-6">
              <dl className="grid grid-cols-2 gap-3 md:grid-cols-5">
                <StatTile label={t.clientCard.last7} value={formatWorkoutCount(countWorkoutsSince(done, 7), language)} />
                <StatTile label={t.clientCard.volume7} value={formatVolume(volumeSince(done, 7), language)} />
                <StatTile label={t.clientCard.last30} value={formatWorkoutCount(countWorkoutsSince(done, 30), language)} />
                <StatTile label={t.clientCard.plans} value={String(clientPlans.length)} />
                <StatTile label={t.clientCard.routines} value={String(clientRoutines.length)} />
              </dl>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <section className="space-y-3 lg:col-span-2">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">{t.clientDetail.recentSessions}</h2>
                    {done.length > 3 && (
                      <button type="button" onClick={() => selectTab('history')} className="text-xs text-blue-400 hover:text-blue-300">
                        {t.clientDetail.viewAll}
                      </button>
                    )}
                  </div>
                  {done.length === 0 ? (
                    <EmptyState title={t.clientDetail.noWorkouts} description={t.clientDetail.noWorkoutsBody(name)} />
                  ) : (
                    <div className="space-y-3">
                      {done.slice(0, 3).map((s) => (
                        <SessionSummaryCard key={s.id} session={s} onClick={() => navigate(clientSessionPath(clientId, s.id))} />
                      ))}
                    </div>
                  )}
                </section>
                {!isArchived && (
                <section className="space-y-3">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">{t.clientDetail.quickActions}</h2>
                  <div className="space-y-2 rounded-2xl border border-line bg-surface/60 p-4">
                    <button
                      type="button"
                      onClick={() => setPlanModal(null)}
                      className="w-full rounded-xl bg-tint/5 px-3 py-2 text-left text-sm font-medium text-fg hover:bg-tint/10"
                    >
                      {t.clientDetail.createPlan}
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(clientNewRoutinePath(clientId))}
                      className="w-full rounded-xl bg-tint/5 px-3 py-2 text-left text-sm font-medium text-fg hover:bg-tint/10"
                    >
                      {t.clientDetail.createRoutine}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAssigningTemplate(true)}
                      className="w-full rounded-xl bg-tint/5 px-3 py-2 text-left text-sm font-medium text-fg hover:bg-tint/10"
                    >
                      {t.clientDetail.assignTemplate}
                    </button>
                  </div>
                </section>
                )}
              </div>
            </div>
          )}

          {tab === 'plans' && (
            <div className="space-y-6">
              {!isArchived && (
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void useExerciseStore.getState().fetchExercises()
                    setImporting(true)
                  }}
                  className="rounded-xl border border-line-strong px-3 py-2 text-sm font-semibold text-secondary hover:bg-tint/5"
                >
                  {t.clientDetail.importJson}
                </button>
                <button
                  type="button"
                  onClick={() => setAssigningTemplate(true)}
                  className="rounded-xl border border-line-strong px-3 py-2 text-sm font-semibold text-secondary hover:bg-tint/5"
                >
                  {t.clientDetail.assignTemplateLower}
                </button>
                <button
                  type="button"
                  onClick={() => setPlanModal(null)}
                  className="rounded-xl border border-line-strong px-3 py-2 text-sm font-semibold text-secondary hover:bg-tint/5"
                >
                  {t.clientDetail.newPlan}
                </button>
                <button
                  type="button"
                  onClick={() => navigate(clientNewRoutinePath(clientId))}
                  className="rounded-xl bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-500"
                >
                  {t.clientDetail.newRoutine}
                </button>
              </div>
              )}
              {groups.length === 0 && loose.length === 0 ? (
                <EmptyState
                  title={t.clientDetail.noPlans}
                  description={isArchived ? t.clientDetail.noPlansArchived(name) : t.clientDetail.noPlansBody(name)}
                />
              ) : (
                <div className="space-y-6">
                  {groups.length > 0 && (
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      {groups.map(({ plan, routines: planRoutines }) => (
                        <section key={plan.id} data-testid="client-plan" className="space-y-3 rounded-2xl border border-line bg-surface/60 p-4">
                          <div className="flex items-center justify-between gap-3">
                            <h3 className="truncate text-base font-semibold text-fg">{plan.name}</h3>
                            <AuthorBadge {...authorOf(plan, trainerId, language)} />
                          </div>
                          {/* Only the plan's author manages it; client-made plans are read-only */}
                          {isAuthoredBy(plan, trainerId) && (
                            <div className="-ml-2 flex flex-wrap gap-1">
                              {!isArchived && (
                                <>
                                  <Link to={clientNewRoutinePath(clientId, plan.id)} aria-label={t.clientDetail.addRoutineTo(plan.name)} className={linkButton}>
                                    {t.clientDetail.addRoutine}
                                  </Link>
                                  <button type="button" aria-label={t.clientDetail.renameNamed(plan.name)} onClick={() => setPlanModal(plan)} className={linkButton}>
                                    {t.common.rename}
                                  </button>
                                </>
                              )}
                              <button type="button" aria-label={t.clientDetail.deleteNamed(plan.name)} onClick={() => askDelete({ kind: 'plan', item: plan })} className={dangerButton}>
                                {t.common.delete}
                              </button>
                            </div>
                          )}
                          {planRoutines.length === 0 ? (
                            <p className="text-xs text-subtle">{t.clientDetail.noRoutinesInPlan}</p>
                          ) : (
                            <ul className="space-y-2">{planRoutines.map((r) => renderRoutine(r, plan.createdBy))}</ul>
                          )}
                        </section>
                      ))}
                    </div>
                  )}
                  {loose.length > 0 && (
                    <section className="space-y-3">
                      <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">{t.clientDetail.loosRoutines}</h2>
                      <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">{loose.map((r) => renderRoutine(r))}</ul>
                    </section>
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'history' &&
            (done.length === 0 ? (
              <EmptyState title={t.clientDetail.noWorkouts} description={t.clientDetail.historyEmpty(name)} />
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {done.map((s) => (
                  <SessionSummaryCard key={s.id} session={s} onClick={() => navigate(clientSessionPath(clientId, s.id))} />
                ))}
              </div>
            ))}

          {tab === 'payments' && <ClientPaymentsTab clientId={clientId} archived={isArchived} />}

          {tab === 'progress' && (
            <ExerciseProgressView
              key={clientId}
              sessions={done}
              selectPrompt={t.progress.selectPromptFor(name)}
              emptyState={
                <EmptyState title={t.clientDetail.progressEmptyTitle} description={t.clientDetail.progressEmpty(name)} />
              }
            />
          )}
        </div>
      )}

      {/* AI JSON import: routines are saved into this client's account (coach-authored, P18.3) */}
      <ImportRoutineModal
        isOpen={importing && !isArchived}
        exercises={exercises}
        exercisesLoading={exercisesLoading}
        onCreateExercise={(input) => useExerciseStore.getState().createExercise(input)}
        destination={t.clientDetail.savedTo(name)}
        onClose={() => setImporting(false)}
        onSaveRoutines={async (inputs) => {
          const store = useClientDetailStore.getState()
          for (const input of inputs) await store.createRoutine(input)
        }}
      />

      <AssignTemplateModal
        isOpen={assigningTemplate && !isArchived}
        clientId={clientId}
        clientName={name}
        onClose={() => setAssigningTemplate(false)}
        onAssigned={() => {
          void useClientDetailStore.getState().loadClient(clientId)
          selectTab('plans')
        }}
      />

      <CreatePlanModal
        isOpen={planModal !== undefined}
        planToEdit={planModal ?? null}
        onClose={() => setPlanModal(undefined)}
        onSubmit={submitPlan}
      />

      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => !deleting && setPendingDelete(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-line bg-surface p-5"
          >
            <h2 id="delete-title" className="text-lg font-semibold text-fg">
              {pendingDelete.kind === 'plan'
                ? t.clientDetail.deletePlanTitle(pendingDelete.item.name)
                : t.clientDetail.deleteRoutineTitle(pendingDelete.item.name)}
            </h2>
            <p className="text-sm text-muted">
              {pendingDelete.kind === 'plan'
                ? t.clientDetail.deletePlanBody(name)
                : t.clientDetail.deleteRoutineBody(name)}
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
                className="flex-1 rounded-xl bg-tint/10 px-4 py-2 text-sm font-semibold text-fg hover:bg-tint/20"
              >
                {t.clientCard.keep}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmingUnlink && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => !unlinking && setConfirmingUnlink(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="unlink-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-line bg-surface p-5"
          >
            <h2 id="unlink-title" className="text-lg font-semibold text-fg">{t.clientDetail.unlinkTitle(name)}</h2>
            <p className="text-sm text-muted">{t.clientDetail.unlinkBody}</p>
            {unlinkError && (
              <p role="alert" className="text-sm text-red-400">
                {unlinkError}
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={unlinking}
                onClick={() => void unlink()}
                className="flex-1 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50"
              >
                {unlinking ? t.clientDetail.unlinking : t.clientDetail.unlink}
              </button>
              <button
                type="button"
                disabled={unlinking}
                onClick={() => setConfirmingUnlink(false)}
                className="flex-1 rounded-xl bg-tint/10 px-4 py-2 text-sm font-semibold text-fg hover:bg-tint/20"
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
