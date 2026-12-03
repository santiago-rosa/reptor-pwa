import { trainerBadgeLabel } from '@/presentation/utils/trainerFormat'

type AuthoredItem = { userId?: string | null; createdBy?: string | null; createdByName?: string | null }

/** "View only" chip next to a coach-assigned item: only the coach can change it (P18.4). */
export function ViewOnlyChip({ item }: { item: AuthoredItem }) {
  const label = trainerBadgeLabel(item)
  if (!label) return null
  return (
    <span
      data-testid="view-only"
      title={`Assigned by ${label}. Only they can change it.`}
      className="inline-flex items-center gap-1 text-[10px] font-medium text-gray-500"
    >
      <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
      </svg>
      View only
    </span>
  )
}

interface TrainerBadgeProps {
  item: AuthoredItem
}

/** "Coach Alex" on plans/routines a trainer assigned; renders nothing for self-created ones. */
export function TrainerBadge({ item }: TrainerBadgeProps) {
  const label = trainerBadgeLabel(item)
  if (!label) return null
  return (
    <span
      data-testid="trainer-badge"
      title={`Assigned by ${label}`}
      className="inline-flex max-w-[11rem] items-center truncate rounded-full border border-purple-500/30 bg-purple-500/15 px-2 py-0.5 text-[10px] font-semibold text-purple-300"
    >
      {label}
    </span>
  )
}
