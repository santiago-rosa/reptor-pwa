import { useState } from 'react'
import type { SessionExercise } from '@/domain/entities/WorkoutSession'
import { useT } from '../i18n/useT'

interface SessionExerciseActionsProps {
  exercise: SessionExercise
  /** The exercise's name as shown in the workout */
  name: string
  onReplace: () => void
  onRemove: () => void
  onClose: () => void
}

/**
 * Replace or remove an exercise mid-workout (P29.1). When sets are already logged, it asks first,
 * since they'll be lost; otherwise it acts at once. Only the workout changes, never the routine.
 */
export function SessionExerciseActions({ exercise, name, onReplace, onRemove, onClose }: SessionExerciseActionsProps) {
  const t = useT()
  const logged = exercise.sets.filter((s) => s.isCompleted).length
  const [confirming, setConfirming] = useState<'remove' | 'replace' | null>(null)

  const choose = (action: 'remove' | 'replace') => {
    if (logged > 0) setConfirming(action)
    else if (action === 'remove') onRemove()
    else onReplace()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs">
      <div className="fixed inset-0" aria-hidden="true" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="exercise-actions-title"
        className="relative w-full max-w-sm rounded-t-2xl sm:rounded-2xl border border-gray-800 bg-gray-900 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-xl z-10 space-y-3"
      >
        <div className="border-b border-gray-800 pb-3">
          <h3 id="exercise-actions-title" className="text-base font-semibold text-white break-words">
            {confirming === 'remove'
              ? t.exerciseActions.removeTitle(name)
              : confirming === 'replace'
                ? t.exerciseActions.replaceTitle(name)
                : name}
          </h3>
          <p className="text-xs text-gray-400">{t.exerciseActions.routineUnchanged}</p>
        </div>

        {confirming ? (
          <div className="space-y-3 py-1">
            <p className="text-xs text-red-300">{t.exerciseActions.loggedBody(logged)}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={confirming === 'remove' ? onRemove : onReplace}
                className="flex-1 rounded-xl bg-red-600 py-2.5 text-xs font-semibold text-white hover:bg-red-500 transition"
              >
                {confirming === 'remove' ? t.exerciseActions.confirmRemove : t.exerciseActions.confirmReplace}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(null)}
                className="flex-1 rounded-xl bg-gray-800 py-2.5 text-xs font-medium text-gray-300 hover:bg-gray-700 hover:text-white transition"
              >
                {t.common.cancel}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => choose('replace')}
              className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-medium text-white hover:bg-gray-800/80 transition"
            >
              <svg className="h-5 w-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
              </svg>
              {t.exerciseActions.replace}
            </button>
            <button
              type="button"
              onClick={() => choose('remove')}
              className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-medium text-red-400 hover:bg-red-950/30 transition"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              {t.exerciseActions.remove}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-gray-800 py-2.5 text-xs font-medium text-gray-300 hover:bg-gray-700 hover:text-white transition"
            >
              {t.common.cancel}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
