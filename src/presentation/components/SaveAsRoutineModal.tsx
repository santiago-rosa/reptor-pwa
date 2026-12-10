import { useState } from 'react'
import { isTimedExercise, type WorkoutSession } from '@/domain/entities/WorkoutSession'
import { useRoutineStore } from '../stores/routineStore'
import { usePlanStore } from '../stores/planStore'
import { isAssignedByCoach } from '../utils/trainerFormat'
import { supersetLabels } from '@/domain/entities/Superset'
import { SupersetBadge } from './Superset'
import { useErrorText, useExerciseName, useT } from '../i18n/useT'

interface SaveAsRoutineModalProps {
  isOpen: boolean
  session: WorkoutSession | null
  onClose: () => void
  onSaved: (routineName: string) => void
  /** `finished`: right after a workout (default). `history`: from a past workout in /history/:id. */
  context?: 'finished' | 'history'
}

export function SaveAsRoutineModal({ isOpen, session, ...props }: SaveAsRoutineModalProps) {
  if (!isOpen || !session) return null
  // Mounted only while open, so each opening starts fresh (P21.1). Keying by session also
  // resets it if a different workout is shown while it's open.
  return <SaveAsRoutineDialog key={session.id} session={session} {...props} />
}

type SaveAsRoutineDialogProps = Omit<SaveAsRoutineModalProps, 'isOpen' | 'session'> & { session: WorkoutSession }

function SaveAsRoutineDialog({ session, onClose, onSaved, context = 'finished' }: SaveAsRoutineDialogProps) {
  const t = useT()
  const errorOf = useErrorText()
  const nameOf = useExerciseName()
  const [name, setName] = useState(session.title || t.saveAsRoutine.defaultName)
  const [planId, setPlanId] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // The routine is the athlete's own, so it can only go into a plan they wrote
  const plans = usePlanStore((s) => s.plans).filter((p) => !isAssignedByCoach(p))
  const createRoutine = useRoutineStore((s) => s.createRoutine)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName || isSubmitting) return

    setIsSubmitting(true)
    setError(null)

    try {
      const routineExercises = session.exercises.map((ex, index) => {
        const completedReps = ex.sets.map((s) => s.reps).filter((r) => r > 0)
        const minReps = completedReps.length > 0 ? Math.min(...completedReps) : 8
        const maxReps = completedReps.length > 0 ? Math.max(...completedReps) : 10

        return {
          exerciseId: ex.exerciseId,
          orderIndex: ex.orderIndex ?? index,
          sets: Math.max(1, ex.sets.length),
          repsMin: minReps,
          repsMax: maxReps > minReps ? maxReps : null,
          // The workout's supersets become the routine's (P24.2b)
          supersetGroup: ex.supersetGroup ?? null,
          // A timed exercise stays timed, targeting its longest set (P27.3)
          targetSeconds: isTimedExercise(ex)
            ? Math.max(0, ...ex.sets.map((s) => s.durationSeconds ?? 0)) || ex.targetSeconds || 30
            : null,
        }
      })

      await createRoutine({
        name: trimmedName,
        planId: planId || null,
        exercises: routineExercises,
      })

      onSaved(trimmedName)
    } catch (err) {
      setError(errorOf(err))
      setIsSubmitting(false)
    }
  }

  const labels = supersetLabels(session.exercises)

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs">
      {/* Backdrop */}
      <div
        className="fixed inset-0"
        aria-hidden="true"
        onClick={onClose}
      />

      {/* Modal Card */}
      <div className="relative w-full max-w-sm rounded-t-2xl sm:rounded-2xl border border-gray-800 bg-gray-900 p-5 shadow-xl z-10 space-y-4 animate-in fade-in slide-in-from-bottom duration-150">
        <div className="border-b border-gray-800 pb-3">
          <div className="flex items-center gap-2">
            {context === 'finished' && <span className="text-lg">🎉</span>}
            <h3 className="text-base font-bold text-white">{context === 'finished' ? t.saveAsRoutine.titleFinished : t.saveAsRoutine.title}</h3>
          </div>
          <p className="text-xs text-gray-400 mt-1">
            {context === 'finished'
              ? t.saveAsRoutine.bodyFinished
              : t.saveAsRoutine.body}
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-900/50 bg-red-950/40 p-2.5 text-xs text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="routine-name-input" className="text-xs font-medium text-gray-400">
              {t.builder.routineName}
            </label>
            <input
              id="routine-name-input"
              type="text"
              autoFocus
              placeholder={t.saveAsRoutine.namePlaceholder}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-gray-800 bg-gray-950 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          {plans.length > 0 && (
            <div className="space-y-1.5">
              <label htmlFor="plan-folder-select" className="text-xs font-medium text-gray-400">
                {t.builder.planFolder}
              </label>
              <select
                id="plan-folder-select"
                value={planId}
                onChange={(e) => setPlanId(e.target.value)}
                className="w-full rounded-xl border border-gray-800 bg-gray-950 px-4 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
              >
                <option value="">{t.builder.noPlanIndividual}</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Exercises Preview */}
          <div className="rounded-xl bg-gray-950/80 border border-gray-800/80 p-3 space-y-1 text-xs text-gray-400">
            <span className="font-semibold text-gray-300 block mb-1">
              {t.saveAsRoutine.included(session.exercises.length)}
            </span>
            {session.exercises.map((ex, idx) => (
              <div key={ex.id || idx} className="flex justify-between truncate">
                <span className="flex min-w-0 items-center gap-1.5">
                  {labels[idx] && <SupersetBadge label={labels[idx]} />}
                  <span className="truncate">{nameOf(ex)}</span>
                </span>
                <span className="text-gray-500 ml-2 shrink-0">{t.units.sets(ex.sets.length)}</span>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 rounded-xl bg-gray-800 py-2.5 text-xs font-medium text-gray-300 hover:bg-gray-700 hover:text-white transition disabled:opacity-50"
            >
              {context === 'finished' ? t.feeling.skip : t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={!name.trim() || isSubmitting}
              className="flex-1 rounded-xl bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              {isSubmitting ? t.common.saving : t.builder.saveRoutine}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
