import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Plan } from '@/domain/entities/Plan'
import { SelectedExerciseRow } from './SelectedExerciseRow'
import { RoutineNotesField } from './RoutineNotesField'
import { useRoutineDraftStore } from '../stores/routineDraftStore'

interface RoutineBuilderFormProps {
  title: string
  subtitle?: ReactNode
  /** Plans the routine may be filed into (already filtered by the caller) */
  plans: Plan[]
  /** The draft's plan, or null when it isn't one of `plans` */
  selectedPlanId: string | null
  /** The draft belongs to this screen (scope/routine match) */
  draftReady: boolean
  submitting: boolean
  errorMessage: string | null
  onCancel: () => void
  onSave: () => void
  /** Edit mode: shows a confirmed delete section with this warning */
  deleteWarning?: string
  onDelete?: () => void
}

/**
 * Desktop routine builder body shared by the trainer screens (a client's routine and a
 * template). Reads and writes the routine draft; the page decides what saving means.
 */
export function RoutineBuilderForm({
  title,
  subtitle,
  plans,
  selectedPlanId,
  draftReady,
  submitting,
  errorMessage,
  onCancel,
  onSave,
  deleteWarning,
  onDelete,
}: RoutineBuilderFormProps) {
  const navigate = useNavigate()
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const name = useRoutineDraftStore((s) => s.name)
  const notes = useRoutineDraftStore((s) => s.notes)
  const exercises = useRoutineDraftStore((s) => s.exercises)
  const setName = useRoutineDraftStore((s) => s.setName)
  const setPlanId = useRoutineDraftStore((s) => s.setPlanId)
  const updateExerciseSets = useRoutineDraftStore((s) => s.updateExerciseSets)
  const updateExerciseReps = useRoutineDraftStore((s) => s.updateExerciseReps)
  const updateExerciseNotes = useRoutineDraftStore((s) => s.updateExerciseNotes)
  const setNotes = useRoutineDraftStore((s) => s.setNotes)
  const removeExercise = useRoutineDraftStore((s) => s.removeExercise)

  const saveDisabled = !draftReady || !name.trim() || exercises.length === 0 || submitting

  return (
    <>
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-white">{title}</h1>
          {subtitle && <p className="truncate text-sm text-gray-400">{subtitle}</p>}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-gray-700 px-4 py-2 text-sm font-semibold text-gray-300 hover:bg-white/5 hover:text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saveDisabled}
            onClick={() => !saveDisabled && onSave()}
            className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting ? 'Saving…' : 'Save routine'}
          </button>
        </div>
      </header>

      {errorMessage && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {errorMessage}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="routine-name" className="text-xs font-medium text-gray-400">
            Routine name
          </label>
          <input
            id="routine-name"
            type="text"
            placeholder="e.g. Upper Body A"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-gray-800 bg-gray-900/80 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="routine-plan" className="text-xs font-medium text-gray-400">
            Plan (optional)
          </label>
          <select
            id="routine-plan"
            value={selectedPlanId ?? ''}
            onChange={(e) => setPlanId(e.target.value || null)}
            className="w-full rounded-xl border border-gray-800 bg-gray-900/80 px-4 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
          >
            <option value="">No plan (individual routine)</option>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <RoutineNotesField value={notes} onChange={setNotes} />

      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400">Exercises ({exercises.length})</h2>
        {exercises.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-800 p-6 text-center text-sm text-gray-500">
            No exercises added yet.
          </div>
        ) : (
          <div className="space-y-3">
            {exercises.map((ex) => (
              <SelectedExerciseRow
                key={ex.exerciseId}
                exercise={ex}
                onUpdateSets={(sets) => updateExerciseSets(ex.exerciseId, sets)}
                onUpdateReps={(min, max) => updateExerciseReps(ex.exerciseId, min, max)}
                onUpdateNotes={(notes) => updateExerciseNotes(ex.exerciseId, notes)}
                onRemove={() => removeExercise(ex.exerciseId)}
              />
            ))}
          </div>
        )}
        <button
          type="button"
          disabled={!draftReady}
          onClick={() => navigate('/exercises/pick?mode=routine')}
          className="w-full rounded-xl border border-dashed border-gray-700 bg-gray-900/40 py-3 text-sm font-semibold text-blue-400 transition hover:border-blue-500 hover:bg-gray-800/50 disabled:opacity-40"
        >
          + Add exercises
        </button>
      </section>

      {onDelete && deleteWarning && (
        <div className="border-t border-gray-800 pt-6">
          {confirmingDelete ? (
            <div className="space-y-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4">
              <p className="text-sm text-red-200">{deleteWarning}</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onDelete}
                  className="flex-1 rounded-xl bg-red-600 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50"
                >
                  Confirm delete
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmingDelete(false)}
                  className="flex-1 rounded-xl bg-white/10 py-2 text-sm font-semibold text-white hover:bg-white/20"
                >
                  Keep
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="w-full rounded-xl border border-red-500/30 py-2.5 text-sm font-semibold text-red-300 hover:bg-red-500/10"
            >
              Delete routine
            </button>
          )}
        </div>
      )}
    </>
  )
}
