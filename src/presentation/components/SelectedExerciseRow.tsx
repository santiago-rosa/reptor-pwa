import { useState } from 'react'
import type { DraftExercise } from '../stores/routineDraftStore'
import { selectOnFocus } from '../utils/selectOnFocus'
import { ROUTINE_NOTES_MAX } from '@/domain/entities/Routine'
import { SupersetBadge } from './Superset'
import { useExerciseName, useT } from '../i18n/useT'

interface SelectedExerciseRowProps {
  exercise: DraftExercise
  onUpdateSets: (sets: number) => void
  onUpdateReps: (repsMin: number, repsMax?: number | null) => void
  /** Coaching cue for this exercise (P20.1) */
  onUpdateNotes: (notes: string) => void
  /** Timed target in seconds, or null for reps (P27.3); no reps/time switch without it */
  onUpdateTarget?: (targetSeconds: number | null) => void
  onRemove: () => void
  /** "A1" when the exercise is part of a superset (P24.2) */
  supersetLabel?: string
}

export function SelectedExerciseRow({
  exercise,
  onUpdateSets,
  onUpdateReps,
  onUpdateNotes,
  onUpdateTarget,
  onRemove,
  supersetLabel,
}: SelectedExerciseRowProps) {
  const t = useT()
  const exerciseName = useExerciseName()(exercise)
  const timed = exercise.targetSeconds != null
  // The cue box stays folded away until there's a note or the user asks for one
  const [showNotes, setShowNotes] = useState(Boolean(exercise.notes))
  // isRange: true when repsMax is set and differs from repsMin
  const [isRange, setIsRange] = useState<boolean>(
    exercise.repsMax != null && exercise.repsMax !== exercise.repsMin
  )

  const handleToggleRange = () => {
    if (isRange) {
      // Switch to single: clear repsMax
      setIsRange(false)
      onUpdateReps(exercise.repsMin, null)
    } else {
      // Switch to range: default max to repsMin + 2
      setIsRange(true)
      onUpdateReps(exercise.repsMin, exercise.repsMin + 2)
    }
  }

  const handleMinChange = (raw: string) => {
    const min = Math.max(1, parseInt(raw) || 1)
    if (isRange) {
      // Keep max >= min
      const max = exercise.repsMax != null ? Math.max(exercise.repsMax, min) : min + 2
      onUpdateReps(min, max)
    } else {
      onUpdateReps(min, null)
    }
  }

  const handleMaxChange = (raw: string) => {
    if (!raw) {
      onUpdateReps(exercise.repsMin, null)
      return
    }
    const max = Math.max(exercise.repsMin, parseInt(raw) || exercise.repsMin)
    onUpdateReps(exercise.repsMin, max)
  }

  return (
    <div className="rounded-xl border border-gray-800 bg-gray-900/80 p-4 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-2">
          {supersetLabel && <SupersetBadge label={supersetLabel} />}
          <h4 className="min-w-0 flex-1 break-words font-semibold text-white text-sm">{exerciseName}</h4>
        </div>
        <button
          type="button"
          aria-label={t.exerciseRow.remove(exerciseName)}
          onClick={onRemove}
          className="shrink-0 rounded-lg p-1 text-gray-400 hover:bg-gray-800 hover:text-red-400 transition"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="mt-3.5 flex items-center justify-between gap-4 border-t border-gray-800/60 pt-3">
        {/* Sets Counter: [-] N [+] */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-400">{t.exerciseRow.sets}</span>
          <div className="flex items-center rounded-lg border border-gray-800 bg-gray-950 p-0.5">
            <button
              type="button"
              aria-label={t.exerciseRow.decreaseSets}
              disabled={exercise.sets <= 1}
              onClick={() => onUpdateSets(exercise.sets - 1)}
              className="h-7 w-7 rounded flex items-center justify-center text-gray-300 hover:bg-gray-800 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              -
            </button>
            <span className="w-7 text-center text-xs font-bold text-white">{exercise.sets}</span>
            <button
              type="button"
              aria-label={t.exerciseRow.increaseSets}
              disabled={exercise.sets >= 10}
              onClick={() => onUpdateSets(exercise.sets + 1)}
              className="h-7 w-7 rounded flex items-center justify-center text-gray-300 hover:bg-gray-800 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              +
            </button>
          </div>
        </div>

        {/* Seconds for a timed exercise (P27.3) */}
        {timed ? (
          <label className="flex items-center gap-1.5 text-xs text-gray-300">
            <input
              type="number"
              {...selectOnFocus}
              min={1}
              inputMode="numeric"
              aria-label={t.exerciseRow.seconds}
              value={exercise.targetSeconds ?? ''}
              onChange={(e) => onUpdateTarget?.(Math.max(1, parseInt(e.target.value, 10) || 1))}
              className="w-16 rounded-lg border border-gray-800 bg-gray-950 px-2 py-1 text-center text-xs text-white focus:border-blue-500 focus:outline-none"
            />
            <span className="text-gray-500">{t.exerciseRow.sec}</span>
          </label>
        ) : (
          /* Reps — single or range */
          <div className="flex items-center gap-2">
            {/* Range toggle pill */}
            <button
              type="button"
              aria-label={isRange ? t.exerciseRow.toSingle : t.exerciseRow.toRange}
              onClick={handleToggleRange}
              className={`rounded-md px-2 py-0.5 text-[10px] font-semibold transition-colors border ${
                isRange
                  ? 'bg-blue-600/20 border-blue-500/50 text-blue-400'
                  : 'bg-gray-800 border-gray-700 text-gray-400 hover:text-gray-200'
              }`}
            >
              {isRange ? t.exerciseRow.range : t.exerciseRow.single}
            </button>

            <div className="flex items-center gap-1 text-xs text-gray-300">
              <input
                type="number"
                {...selectOnFocus}
                min={1}
                max={100}
                aria-label={isRange ? t.exerciseRow.minReps : t.exerciseRow.reps}
                value={exercise.repsMin}
                onChange={(e) => handleMinChange(e.target.value)}
                className="w-12 rounded-lg border border-gray-800 bg-gray-950 px-2 py-1 text-center text-xs text-white focus:border-blue-500 focus:outline-none"
              />
              {isRange && (
                <>
                  <span className="text-gray-500 select-none">–</span>
                  <input
                    type="number"
                    {...selectOnFocus}
                    min={exercise.repsMin}
                    max={100}
                    aria-label={t.exerciseRow.maxReps}
                    value={exercise.repsMax ?? ''}
                    onChange={(e) => handleMaxChange(e.target.value)}
                    className="w-12 rounded-lg border border-gray-800 bg-gray-950 px-2 py-1 text-center text-xs text-white focus:border-blue-500 focus:outline-none"
                  />
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {onUpdateTarget && (
        <div role="group" aria-label={t.exerciseRow.targetFor(exerciseName)} className="mt-2.5 flex items-center gap-1.5">
          {([false, true] as const).map((isTime) => (
            <button
              key={String(isTime)}
              type="button"
              aria-pressed={timed === isTime}
              onClick={() => onUpdateTarget(isTime ? exercise.targetSeconds ?? 30 : null)}
              className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                timed === isTime
                  ? 'bg-blue-600/20 border-blue-500/50 text-blue-400'
                  : 'bg-gray-800 border-gray-700 text-gray-400 hover:text-gray-200'
              }`}
            >
              {isTime ? t.exerciseRow.time : t.exerciseRow.reps}
            </button>
          ))}
        </div>
      )}

      <div className="mt-3">
        {showNotes ? (
          <textarea
            rows={2}
            maxLength={ROUTINE_NOTES_MAX}
            aria-label={t.exerciseRow.notesFor(exerciseName)}
            placeholder={t.exerciseRow.cuePlaceholder}
            value={exercise.notes ?? ''}
            onChange={(e) => onUpdateNotes(e.target.value)}
            className="w-full resize-y rounded-lg border border-gray-800 bg-gray-950 px-3 py-2 text-xs text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => setShowNotes(true)}
            className="text-xs font-medium text-blue-400 hover:text-blue-300"
          >
            {t.exerciseRow.addNote}
          </button>
        )}
      </div>
    </div>
  )
}
