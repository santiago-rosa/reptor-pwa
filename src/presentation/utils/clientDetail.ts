import type { Plan } from '@/domain/entities/Plan'
import { DICTIONARIES } from '../i18n/dictionaries'
import type { Language } from '../i18n/languages'
import type { Routine } from '@/domain/entities/Routine'
import { workingVolume, type WorkoutSession } from '@/domain/entities/WorkoutSession'

export type ClientDetailTab = 'overview' | 'plans' | 'history' | 'progress' | 'payments'

export const clientDetailTabs = (language: Language = 'en'): { id: ClientDetailTab; label: string }[] =>
  (['overview', 'plans', 'history', 'progress', 'payments'] as const).map((id) => ({ id, label: DICTIONARIES[language].clientDetailTabs[id] }))

export const CLIENT_DETAIL_TABS = clientDetailTabs('en')

export const isClientDetailTab = (value: string | null): value is ClientDetailTab =>
  CLIENT_DETAIL_TABS.some((t) => t.id === value)

export type AuthorKind = 'you' | 'client' | 'unknown'

/**
 * Who wrote a plan/routine, from the viewing trainer's point of view. A coach reads only their
 * own items and the client's (P30.1, RLS), so anything else is shown as unknown.
 */
export function authorOf(
  item: Pick<Plan, 'createdBy' | 'createdByName' | 'userId'>,
  trainerId: string | null | undefined,
  language: Language = 'en'
): { kind: AuthorKind; label: string } {
  const t = DICTIONARIES[language].author
  if (!item.createdBy) return { kind: 'unknown', label: t.unknown }
  if (trainerId && item.createdBy === trainerId) return { kind: 'you', label: t.you }
  if (item.createdBy === item.userId) return { kind: 'client', label: t.client }
  return { kind: 'unknown', label: t.unknown }
}

/**
 * Trainer view: only the author manages a plan/routine (P18.4). Client-made items are
 * read-only. RLS enforces this; the UI only hides the actions.
 */
export const isAuthoredBy = (item: Pick<Plan, 'createdBy'>, trainerId: string | null | undefined): boolean =>
  !!trainerId && item.createdBy === trainerId

export interface PlanGroup {
  plan: Plan
  routines: Routine[]
}

/** Plans (with their routines) by name, plus routines that belong to no (visible) plan. */
export function groupByPlan(plans: Plan[], routines: Routine[]): { groups: PlanGroup[]; loose: Routine[] } {
  const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name)
  const planIds = new Set(plans.map((p) => p.id))
  const groups = [...plans].sort(byName).map((plan) => ({
    plan,
    routines: routines.filter((r) => r.planId === plan.id).sort(byName),
  }))
  const loose = routines.filter((r) => !r.planId || !planIds.has(r.planId)).sort(byName)
  return { groups, loose }
}

/** Completed sessions, newest first. */
export const finishedSessions = (sessions: WorkoutSession[]) =>
  sessions
    .filter((s) => s.finishedAt)
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())

/** Completed sessions started within the last `days` days. */
export function countWorkoutsSince(sessions: WorkoutSession[], days: number, now = new Date()): number {
  const since = now.getTime() - days * 86_400_000
  return sessions.filter((s) => s.finishedAt && new Date(s.startedAt).getTime() >= since).length
}

/**
 * Total kg (Σ weight × reps of completed, non-warm-up sets) in finished sessions started within
 * the last `days` days. Same rule as get_trainer_client_stats().volume_last_7_days (P19.3, P24.1).
 */
export function volumeSince(sessions: WorkoutSession[], days: number, now = new Date()): number {
  const since = now.getTime() - days * 86_400_000
  let total = 0
  for (const s of sessions) {
    if (!s.finishedAt || new Date(s.startedAt).getTime() < since) continue
    for (const ex of s.exercises) total += workingVolume(ex.sets)
  }
  return total
}

/** Trainer routes for one client's plans & routines. */
export const clientPlansPath = (clientId: string) => `/trainer/clients/${clientId}?tab=plans`
export const clientHistoryPath = (clientId: string) => `/trainer/clients/${clientId}?tab=history`
export const clientPaymentsPath = (clientId: string) => `/trainer/clients/${clientId}?tab=payments`
export const clientSessionPath = (clientId: string, sessionId: string) =>
  `/trainer/clients/${clientId}/history/${sessionId}`
export const clientNewRoutinePath = (clientId: string, planId?: string | null) =>
  `/trainer/clients/${clientId}/routines/new${planId ? `?planId=${encodeURIComponent(planId)}` : ''}`
export const clientEditRoutinePath = (clientId: string, routineId: string) =>
  `/trainer/clients/${clientId}/routines/${routineId}/edit`
