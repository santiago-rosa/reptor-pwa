import { trainerBadgeLabel } from '@/presentation/utils/trainerFormat'

interface TrainerBadgeProps {
  item: { userId?: string | null; createdBy?: string | null; createdByName?: string | null }
}

/** "Coach Alex" on plans/routines a trainer assigned; renders nothing for self-created ones. */
export function TrainerBadge({ item }: TrainerBadgeProps) {
  const label = trainerBadgeLabel(item)
  if (!label) return null
  return (
    <span
      data-testid="trainer-badge"
      title="Assigned by your trainer"
      className="inline-flex max-w-[11rem] items-center truncate rounded-full border border-purple-500/30 bg-purple-500/15 px-2 py-0.5 text-[10px] font-semibold text-purple-300"
    >
      {label}
    </span>
  )
}
