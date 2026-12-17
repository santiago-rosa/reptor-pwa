import { trainerBadgeLabel } from '@/presentation/utils/trainerFormat'
import { useLanguage, useT } from '../i18n/useT'

type AuthoredItem = { userId?: string | null; createdBy?: string | null; createdByName?: string | null }

/** "View only" chip next to a coach-assigned item: only the coach can change it (P18.4). */
export function ViewOnlyChip({ item }: { item: AuthoredItem }) {
  const t = useT()
  const language = useLanguage()
  const label = trainerBadgeLabel(item, language)
  if (!label) return null
  return (
    <span
      data-testid="view-only"
      title={t.badges.assignedByOnly(label)}
      className="inline-flex items-center gap-1 text-[10px] font-medium text-subtle"
    >
      <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
      </svg>
      {t.badges.viewOnly}
    </span>
  )
}

interface TrainerBadgeProps {
  item: AuthoredItem
}

/** "Coach Alex" on plans/routines a trainer assigned; renders nothing for self-created ones. */
export function TrainerBadge({ item }: TrainerBadgeProps) {
  const t = useT()
  const language = useLanguage()
  const label = trainerBadgeLabel(item, language)
  if (!label) return null
  return (
    <span
      data-testid="trainer-badge"
      title={t.badges.assignedBy(label)}
      className="inline-flex max-w-[11rem] items-center truncate rounded-full border border-purple-500/30 bg-purple-500/15 px-2 py-0.5 text-[10px] font-semibold text-purple-300"
    >
      {label}
    </span>
  )
}

/** The gym a gym plan or routine comes from (P36.4a); "Gym" once the member has left it. Nothing on personal items. */
export function GymBadge({ item }: { item: { orgId?: string | null; orgName?: string | null } }) {
  const t = useT()
  if (!item.orgId) return null
  const label = item.orgName || t.badges.gym
  return (
    <span
      data-testid="gym-badge"
      title={t.badges.fromGym(label)}
      className="inline-flex max-w-[11rem] items-center truncate rounded-full border border-teal-500/30 bg-teal-500/15 px-2 py-0.5 text-[10px] font-semibold text-teal-300"
    >
      {label}
    </span>
  )
}
