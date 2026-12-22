import { useState } from 'react'
import {
  ATHLETE_NOTES_MAX,
  formatDuration,
  isTimedExercise,
  type SessionExercise,
  type SessionSet,
} from '@/domain/entities/WorkoutSession'
import type { SetUpdateData } from '@/presentation/stores/workoutSessionStore'
import { SessionSetRow } from './SessionSetRow'
import { CoachingNote } from './CoachingNote'
import { formatReps } from '@/presentation/utils/formatReps'
import { formatDate } from '../i18n/format'
import { SupersetBadge } from './Superset'
import { ExerciseDemoButton } from './ExerciseDemo'
import { useExerciseName, useLanguage, useT } from '../i18n/useT'

interface SessionExerciseCardProps {
  exercise: SessionExercise
  previousSets?: Map<number, SessionSet>
  /** The athlete's most recent note on this exercise from an earlier workout (P29.2) */
  previousNote?: { notes: string; date: Date | string } | null
  onUpdateSet: (setNumber: number, data: SetUpdateData) => void
  onToggleSetLogged: (setNumber: number) => void
  onAddSet: () => void
  onRemoveLastSet: () => void
  /** "A1" when the exercise is part of a superset (P24.2) */
  supersetLabel?: string
  /** The athlete's own note on this exercise (P24.3); no note field without it */
  onUpdateNotes?: (notes: string) => void
  /** Switch between reps and time (P27.3); offered only for exercises without a routine target */
  onSetTimed?: (timed: boolean) => void
  /** Opens replace / remove for this exercise (P29.1) */
  onOpenActions?: () => void
}

export function SessionExerciseCard({
  exercise,
  previousSets,
  previousNote,
  onUpdateSet,
  onToggleSetLogged,
  onAddSet,
  onRemoveLastSet,
  supersetLabel,
  onUpdateNotes,
  onSetTimed,
  onOpenActions,
}: SessionExerciseCardProps) {
  const t = useT()
  const language = useLanguage()
  const nameOf = useExerciseName()
  // The note box stays folded away until there's a note or the athlete asks for one
  const [showNotes, setShowNotes] = useState(Boolean(exercise.athleteNotes))
  const exerciseName = nameOf(exercise)
  const completedCount = exercise.sets.filter((s) => s.isCompleted).length
  const totalCount = exercise.sets.length
  const timed = isTimedExercise(exercise)
  const canSwitchKind = onSetTimed !== undefined && exercise.repTargetMin == null && exercise.targetSeconds == null

  return (
    <div className="rounded-2xl border border-line bg-surface/70 p-4 space-y-3">
      {/* Exercise Card Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            {supersetLabel && <SupersetBadge label={supersetLabel} />}
            <h3 className="min-w-0 font-bold ts-sm text-fg break-words">
              {exerciseName}
            </h3>
          </div>
          {exercise.targetSeconds != null ? (
            <p className="ts-2xs text-subtle mt-0.5">{t.exerciseCard.target(formatDuration(exercise.targetSeconds))}</p>
          ) : (
            exercise.repTargetMin != null && (
              <p className="ts-2xs text-subtle mt-0.5">
                {t.exerciseCard.target(formatReps(exercise.repTargetMin, exercise.repTargetMax, language))}
              </p>
            )
          )}
          {canSwitchKind && (
            <button
              type="button"
              onClick={() => onSetTimed(!timed)}
              className="mt-1 ts-2xs font-medium text-blue-400 hover:text-blue-300"
            >
              {timed ? t.exerciseCard.toReps : t.exerciseCard.toTime}
            </button>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <ExerciseDemoButton exerciseId={exercise.exerciseId} name={exerciseName} className="mr-0.5" />
          <span className="ts-xs font-medium text-muted bg-raised px-2.5 py-1 rounded-full">
            {t.exerciseCard.setsDone(completedCount, totalCount)}
          </span>
          {onOpenActions && (
            <button
              type="button"
              onClick={onOpenActions}
              aria-label={t.exerciseActions.open(exerciseName)}
              className="-mr-1 rounded-lg p-1.5 text-muted hover:bg-raised hover:text-fg"
            >
              <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="5" cy="12" r="1.8" />
                <circle cx="12" cy="12" r="1.8" />
                <circle cx="19" cy="12" r="1.8" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {exercise.routineNotes && <CoachingNote notes={exercise.routineNotes} label={t.exerciseCard.coachingCue} />}

      {/* What the athlete told themselves last time (P29.2), read-only */}
      {previousNote && (
        <div role="note" aria-label={t.exerciseCard.lastNote(formatDate(previousNote.date, language))} className="rounded-xl border border-sky-500/20 bg-sky-500/10 px-3 py-2">
          <p className="ts-2xs font-semibold text-sky-300">{t.exerciseCard.lastNote(formatDate(previousNote.date, language))}</p>
          <p className="ts-xs mt-0.5 min-w-0 whitespace-pre-line break-words text-sky-50">{previousNote.notes}</p>
        </div>
      )}

      {/* Table Column Headers */}
      <div className="grid grid-cols-[28px_1fr_1fr_46px_36px] gap-1.5 px-2 ts-2xs font-bold text-subtle uppercase tracking-wider">
        <span className="text-center">{t.exerciseCard.set}</span>
        <span className="text-center">{t.exerciseCard.kg}</span>
        <span className="text-center">{timed ? t.exerciseCard.sec : t.exerciseCard.reps}</span>
        <span className="text-center">{t.exerciseCard.rpe}</span>
        <span className="text-center">{t.exerciseCard.done}</span>
      </div>

      {/* Set Rows */}
      <div className="space-y-1.5">
        {exercise.sets.map((set) => (
          <SessionSetRow
            key={set.id}
            set={set}
            previousSet={previousSets?.get(set.setNumber)}
            onUpdate={(data) => onUpdateSet(set.setNumber, data)}
            onToggleLogged={() => onToggleSetLogged(set.setNumber)}
            timed={timed}
            targetSeconds={exercise.targetSeconds}
          />
        ))}
      </div>

      {/* Actions (Add Set / Remove Last Set) */}
      <div className="flex items-center justify-between pt-1 ts-xs">
        <button
          type="button"
          onClick={onAddSet}
          className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-raised/80 text-blue-400 hover:bg-raised hover:text-blue-300 font-semibold transition"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
          </svg>
          {t.exerciseCard.addSet}
        </button>

        {exercise.sets.length > 1 && (
          <button
            type="button"
            onClick={onRemoveLastSet}
            className="py-1.5 px-2.5 text-muted hover:text-red-400 font-medium transition"
          >
            {t.exerciseCard.removeLastSet}
          </button>
        )}
      </div>

      {/* The athlete's own note (P24.3): saved with the workout, visible to their coach */}
      {onUpdateNotes &&
        (showNotes ? (
          <textarea
            rows={2}
            maxLength={ATHLETE_NOTES_MAX}
            aria-label={t.exerciseCard.yourNoteOn(exerciseName)}
            placeholder={t.exerciseCard.notePlaceholder}
            value={exercise.athleteNotes ?? ''}
            onChange={(e) => onUpdateNotes(e.target.value)}
            className="w-full resize-y rounded-lg border border-line bg-canvas px-3 py-2 ts-xs text-fg placeholder-subtle focus:border-blue-500 focus:outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => setShowNotes(true)}
            className="ts-xs font-medium text-blue-400 hover:text-blue-300"
          >
            {t.exerciseCard.addNote}
          </button>
        ))}
    </div>
  )
}
