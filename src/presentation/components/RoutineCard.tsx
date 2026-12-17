import type { Routine } from '@/domain/entities/Routine'
import { formatTarget } from '@/presentation/utils/formatReps'
import { isAssignedByCoach } from '@/presentation/utils/trainerFormat'
import { GymBadge, TrainerBadge, ViewOnlyChip } from './TrainerBadge'
import { useExerciseName } from '../i18n/useT'
import { useLanguage, useT } from '../i18n/useT'

interface RoutineCardProps {
  routine: Routine
  onStart?: (routine: Routine) => void
  onMenuClick?: (routine: Routine) => void
  /** Inside a plan by the same author, the plan's badge already says who assigned it */
  hideBadge?: boolean
}

export function RoutineCard({ routine, onStart, onMenuClick, hideBadge = false }: RoutineCardProps) {
  const t = useT()
  const language = useLanguage()
  const nameOf = useExerciseName()
  // A coach's routine is start-only for the athlete: no edit/move/delete menu
  const canManage = !isAssignedByCoach(routine)
  const exercisesCount = routine.exercises.length
  const totalSets = routine.exercises.reduce((sum, ex) => sum + (ex.sets || 0), 0)

  // The first exercise's target: its reps, or its seconds when timed (P27.3)
  const repsSummary = (() => {
    const first = routine.exercises[0]
    if (!first) return null
    return formatTarget(first.repsMin, first.repsMax, first.targetSeconds, language)
  })()

  // Preview names of first 3 exercises
  const previewNames = routine.exercises
    .slice(0, 3)
    .map((ex) => nameOf(ex))
    .join(', ')

  return (
    <div className="rounded-xl border border-line bg-surface/80 p-4 transition-colors hover:border-line-strong">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-semibold text-fg">{routine.name}</h3>
          <p className="mt-0.5 text-xs text-muted">
            {t.routineCard.summary(exercisesCount, totalSets)}{repsSummary ? ` · ${repsSummary}` : ''}
          </p>
          {previewNames && (
            <p className="mt-2 line-clamp-2 break-words text-xs text-subtle">{previewNames}{routine.exercises.length > 3 ? '...' : ''}</p>
          )}
        </div>

        {onMenuClick && canManage && (
          <button
            type="button"
            aria-label={t.routineCard.menu}
            onClick={(e) => {
              e.stopPropagation()
              onMenuClick(routine)
            }}
            className="rounded-lg p-1.5 text-muted hover:bg-raised hover:text-fg"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
            </svg>
          </button>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {!hideBadge && (
            <>
              <GymBadge item={routine} />
              <TrainerBadge item={routine} />
              <ViewOnlyChip item={routine} />
            </>
          )}
        </div>
        <button
          type="button"
          onClick={() => onStart?.(routine)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-500 active:scale-95"
        >
          <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
          </svg>
          {t.common.start}
        </button>
      </div>
    </div>
  )
}
