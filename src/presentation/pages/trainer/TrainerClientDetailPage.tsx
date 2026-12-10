import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import type { Plan } from '@/domain/entities/Plan'
import type { Routine } from '@/domain/entities/Routine'
import { EmptyState } from '../../components/EmptyState'
import { CreatePlanModal } from '../../components/CreatePlanModal'
import { AssignTemplateModal } from '../../components/AssignTemplateModal'
import { ImportRoutineModal } from '../../components/ImportRoutineModal'
import { useExerciseStore } from '../../stores/exerciseStore'
import { usePickableExercises } from '../../hooks/usePickableExercises'
import type { PickScope } from '../../utils/pickableExercises'
import { SessionSummaryCard } from '../../components/SessionSummaryCard'
import { ExerciseProgressView } from '../../components/ExerciseProgressView'
import { useAuthStore } from '../../stores/authStore'
import { useTrainerClientsStore } from '../../stores/trainerClientsStore'
import { useClientDetailStore } from '../../stores/clientDetailStore'
import { clientDisplayName, formatLastWorkout, formatVolume, formatWorkoutCount } from '../../utils/clientRoster'
import {
  CLIENT_DETAIL_TABS,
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
import { useT } from '../../i18n/useT'

const BADGE_STYLES: Record<AuthorKind, string> = {
  you: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
  client: 'bg-gray-800 text-gray-300 border-gray-700',
  trainer: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  unknown: 'bg-gray-800 text-gray-500 border-gray-700',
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

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-gray-800 bg-gray-900/60 p-4">
      <dt className="text-[11px] uppercase tracking-wider text-gray-500">{label}</dt>
      <dd className="mt-1 text-lg font-bold text-white">{value}</dd>
    </div>
  )
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
const NONE: never[] = []

type PendingDelete = { kind: 'plan'; item: Plan } | { kind: 'routine'; item: Routine }

const linkButton = 'rounded-lg px-2 py-1 text-xs font-medium text-gray-400 hover:bg-white/5 hover:text-white'
const dangerButton = 'rounded-lg px-2 py-1 text-xs font-medium text-red-400 hover:bg-red-500/10 hover:text-red-300'

export function TrainerClientDetailPage() {
  const t = useT()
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
      setUnlinkError(err instanceof Error ? err.message : 'Could not unlink client')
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
      setDeleteError(err instanceof Error ? err.message : 'Could not delete')
    } finally {
      setDeleting(false)
    }
  }

  const askDelete = (next: PendingDelete) => {
    setDeleteError(null)
    setPendingDelete(next)
  }

  const backLink = (
    <Link to="/trainer/clients" className="text-sm text-gray-400 hover:text-white">
      ← Back to clients
    </Link>
  )

  if (!link) {
    return (
      <div className="space-y-6">
        {backLink}
        {!rosterFetched && !rosterError ? (
          <Spinner label="Loading client" />
        ) : rosterError && !rosterFetched ? (
          <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {rosterError}
          </div>
        ) : (
          <EmptyState
            title="Client not available"
            description="This athlete isn't one of your clients, or the invite hasn't been accepted yet."
          />
        )}
      </div>
    )
  }

  const name = clientDisplayName(link)
  const lastWorkoutAt = isCurrent && done[0] ? done[0].startedAt : stats?.lastWorkoutAt
  const hasData = done.length > 0 || clientPlans.length > 0 || clientRoutines.length > 0
  // Not loaded yet for this client, or loading with nothing to show
  const showSpinner = (!isCurrent && !error) || (loading && !hasData)

  const endedOn = link.endedAt ? new Date(link.endedAt).toLocaleDateString() : null

  const renderRoutine = (routine: Routine, parentAuthor?: string | null) => {
    const author = authorOf(routine, trainerId)
    // Only the author manages a routine; after unlink, only deleting is left
    const mine = isAuthoredBy(routine, trainerId)
    return (
      <li key={routine.id} className="flex items-center justify-between gap-3 rounded-xl bg-gray-950/60 px-3 py-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-white">{routine.name}</p>
          <p className="text-xs text-gray-500">{plural(routine.exercises.length, 'exercise')}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {/* Inside a plan, only badge routines whose author differs from the plan's */}
          {routine.createdBy !== parentAuthor && <AuthorBadge {...author} />}
          {mine && !isArchived && (
            <Link to={clientEditRoutinePath(clientId, routine.id)} aria-label={`Edit ${routine.name}`} className={linkButton}>
              Edit
            </Link>
          )}
          {mine && (
            <button type="button" aria-label={`Delete ${routine.name}`} onClick={() => askDelete({ kind: 'routine', item: routine })} className={dangerButton}>
              Delete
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
            <h1 className="truncate text-2xl font-bold tracking-tight text-white">{name}</h1>
            {link.clientName && link.clientEmail && <p className="truncate text-sm text-gray-400">{link.clientEmail}</p>}
            <span className="mt-1 inline-flex rounded-full border border-gray-700 bg-gray-900 px-2.5 py-0.5 text-xs text-gray-300">
              Last workout: {formatLastWorkout(lastWorkoutAt)}
            </span>
          </div>
        </div>
        {!isArchived && (
          <button
            type="button"
            onClick={() => setConfirmingUnlink(true)}
            className="self-start rounded-xl border border-gray-700 px-4 py-2 text-sm font-semibold text-gray-300 hover:border-red-500/50 hover:bg-red-500/10 hover:text-red-300 md:self-auto"
          >
            Unlink client
          </button>
        )}
      </header>

      {isArchived && (
        <div role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
          No longer connected{endedOn ? ` since ${endedOn}` : ''}. This is a read-only record: you see their history up to
          the unlink date, and the plans you wrote for them, which you can still delete. Send a new invite to work together again.
        </div>
      )}

      <div role="tablist" aria-label="Client sections" className="flex gap-1 overflow-x-auto rounded-xl bg-gray-900 p-1">
        {CLIENT_DETAIL_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => selectTab(t.id)}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-sm transition-colors ${
              tab === t.id ? 'bg-gray-800 font-semibold text-white' : 'text-gray-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void useClientDetailStore.getState().loadClient(clientId)}
            className="shrink-0 rounded-lg bg-red-500/20 px-3 py-1 text-xs font-semibold text-red-200 hover:bg-red-500/30"
          >
            Retry
          </button>
        </div>
      )}

      {showSpinner ? (
        <Spinner label="Loading client data" />
      ) : (
        <div role="tabpanel" aria-label={CLIENT_DETAIL_TABS.find((t) => t.id === tab)!.label}>
          {tab === 'overview' && (
            <div className="space-y-6">
              <dl className="grid grid-cols-2 gap-3 md:grid-cols-5">
                <StatTile label="Last 7 days" value={formatWorkoutCount(countWorkoutsSince(done, 7))} />
                <StatTile label="Volume, 7 days" value={formatVolume(volumeSince(done, 7))} />
                <StatTile label="Last 30 days" value={formatWorkoutCount(countWorkoutsSince(done, 30))} />
                <StatTile label="Plans" value={String(clientPlans.length)} />
                <StatTile label="Routines" value={String(clientRoutines.length)} />
              </dl>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <section className="space-y-3 lg:col-span-2">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400">Recent sessions</h2>
                    {done.length > 3 && (
                      <button type="button" onClick={() => selectTab('history')} className="text-xs text-blue-400 hover:text-blue-300">
                        View all
                      </button>
                    )}
                  </div>
                  {done.length === 0 ? (
                    <EmptyState title="No workouts yet" description={`${name} hasn't finished a workout yet.`} />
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
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400">Quick actions</h2>
                  <div className="space-y-2 rounded-2xl border border-gray-800 bg-gray-900/60 p-4">
                    <button
                      type="button"
                      onClick={() => setPlanModal(null)}
                      className="w-full rounded-xl bg-white/5 px-3 py-2 text-left text-sm font-medium text-white hover:bg-white/10"
                    >
                      + Create Plan
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(clientNewRoutinePath(clientId))}
                      className="w-full rounded-xl bg-white/5 px-3 py-2 text-left text-sm font-medium text-white hover:bg-white/10"
                    >
                      + Create Routine
                    </button>
                    <button
                      type="button"
                      onClick={() => setAssigningTemplate(true)}
                      className="w-full rounded-xl bg-white/5 px-3 py-2 text-left text-sm font-medium text-white hover:bg-white/10"
                    >
                      Assign Template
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
                  className="rounded-xl border border-gray-700 px-3 py-2 text-sm font-semibold text-gray-200 hover:bg-white/5"
                >
                  Import JSON
                </button>
                <button
                  type="button"
                  onClick={() => setAssigningTemplate(true)}
                  className="rounded-xl border border-gray-700 px-3 py-2 text-sm font-semibold text-gray-200 hover:bg-white/5"
                >
                  Assign template
                </button>
                <button
                  type="button"
                  onClick={() => setPlanModal(null)}
                  className="rounded-xl border border-gray-700 px-3 py-2 text-sm font-semibold text-gray-200 hover:bg-white/5"
                >
                  + New plan
                </button>
                <button
                  type="button"
                  onClick={() => navigate(clientNewRoutinePath(clientId))}
                  className="rounded-xl bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-500"
                >
                  + New routine
                </button>
              </div>
              )}
              {groups.length === 0 && loose.length === 0 ? (
                <EmptyState
                  title="No plans or routines"
                  description={isArchived ? `You have no plans left in ${name}'s account.` : `${name} doesn't have any plans or routines yet.`}
                />
              ) : (
                <div className="space-y-6">
                  {groups.length > 0 && (
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      {groups.map(({ plan, routines: planRoutines }) => (
                        <section key={plan.id} data-testid="client-plan" className="space-y-3 rounded-2xl border border-gray-800 bg-gray-900/60 p-4">
                          <div className="flex items-center justify-between gap-3">
                            <h3 className="truncate text-base font-semibold text-white">{plan.name}</h3>
                            <AuthorBadge {...authorOf(plan, trainerId)} />
                          </div>
                          {/* Only the plan's author manages it; client-made and co-coach plans are read-only */}
                          {isAuthoredBy(plan, trainerId) && (
                            <div className="-ml-2 flex flex-wrap gap-1">
                              {!isArchived && (
                                <>
                                  <Link to={clientNewRoutinePath(clientId, plan.id)} aria-label={`Add routine to ${plan.name}`} className={linkButton}>
                                    + Routine
                                  </Link>
                                  <button type="button" aria-label={`Rename ${plan.name}`} onClick={() => setPlanModal(plan)} className={linkButton}>
                                    Rename
                                  </button>
                                </>
                              )}
                              <button type="button" aria-label={`Delete ${plan.name}`} onClick={() => askDelete({ kind: 'plan', item: plan })} className={dangerButton}>
                                Delete
                              </button>
                            </div>
                          )}
                          {planRoutines.length === 0 ? (
                            <p className="text-xs text-gray-500">No routines in this plan.</p>
                          ) : (
                            <ul className="space-y-2">{planRoutines.map((r) => renderRoutine(r, plan.createdBy))}</ul>
                          )}
                        </section>
                      ))}
                    </div>
                  )}
                  {loose.length > 0 && (
                    <section className="space-y-3">
                      <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400">Routines not in a plan</h2>
                      <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">{loose.map((r) => renderRoutine(r))}</ul>
                    </section>
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'history' &&
            (done.length === 0 ? (
              <EmptyState title="No workouts yet" description={`${name}'s finished workouts will appear here.`} />
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {done.map((s) => (
                  <SessionSummaryCard key={s.id} session={s} onClick={() => navigate(clientSessionPath(clientId, s.id))} />
                ))}
              </div>
            ))}

          {tab === 'progress' && (
            <ExerciseProgressView
              key={clientId}
              sessions={done}
              selectPrompt={t.progress.selectPromptFor(name)}
              emptyState={
                <EmptyState title="No progress data yet" description={`Charts appear once ${name} finishes a workout with completed sets.`} />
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
        destination={`Saved to ${name}'s account`}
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
            className="w-full max-w-sm space-y-4 rounded-2xl border border-gray-800 bg-gray-900 p-5"
          >
            <h2 id="delete-title" className="text-lg font-semibold text-white">
              Delete {pendingDelete.kind} &quot;{pendingDelete.item.name}&quot;?
            </h2>
            <p className="text-sm text-gray-400">
              {pendingDelete.kind === 'plan'
                ? `It's removed from ${name}'s account. Its routines stay, as individual routines.`
                : `It's removed from ${name}'s account. Their past workouts stay in their history.`}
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
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="flex-1 rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20"
              >
                Keep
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
            className="w-full max-w-sm space-y-4 rounded-2xl border border-gray-800 bg-gray-900 p-5"
          >
            <h2 id="unlink-title" className="text-lg font-semibold text-white">Unlink {name}?</h2>
            <p className="text-sm text-gray-400">
              The plans you wrote are removed from their routines; you keep them here and can still delete them. You keep
              read-only access to the workouts they logged until now, but not to new ones. Their own plans and history stay
              with them. To work together again, send a new invite.
            </p>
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
                {unlinking ? 'Unlinking…' : 'Unlink'}
              </button>
              <button
                type="button"
                disabled={unlinking}
                onClick={() => setConfirmingUnlink(false)}
                className="flex-1 rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20"
              >
                Keep
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
