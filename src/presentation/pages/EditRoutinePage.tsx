import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useRoutineDraftStore, draftExercisesToInput } from '../stores/routineDraftStore'
import { useRoutineStore } from '../stores/routineStore'
import { usePlanStore } from '../stores/planStore'
import { RoutineExerciseList } from '../components/RoutineExerciseList'
import { RoutineNotesField } from '../components/RoutineNotesField'
import { isAssignedByCoach, trainerBadgeLabel } from '../utils/trainerFormat'
import { useErrorText, useLanguage, useT } from '../i18n/useT'

export function EditRoutinePage() {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const routines = useRoutineStore((s) => s.routines)
  const routinesLoading = useRoutineStore((s) => s.loading)
  const fetchRoutines = useRoutineStore((s) => s.fetchRoutines)
  const updateRoutine = useRoutineStore((s) => s.updateRoutine)
  const deleteRoutine = useRoutineStore((s) => s.deleteRoutine)

  const plans = usePlanStore((s) => s.plans)
  const fetchPlans = usePlanStore((s) => s.fetchPlans)

  const routineId = useRoutineDraftStore((s) => s.routineId)
  const name = useRoutineDraftStore((s) => s.name)
  const notes = useRoutineDraftStore((s) => s.notes)
  const planId = useRoutineDraftStore((s) => s.planId)
  const exercises = useRoutineDraftStore((s) => s.exercises)
  const setName = useRoutineDraftStore((s) => s.setName)
  const setPlanId = useRoutineDraftStore((s) => s.setPlanId)
  const setNotes = useRoutineDraftStore((s) => s.setNotes)
  const loadFromRoutine = useRoutineDraftStore((s) => s.loadFromRoutine)
  const resetDraft = useRoutineDraftStore((s) => s.reset)

  useEffect(() => {
    fetchRoutines()
    fetchPlans()
  }, [fetchRoutines, fetchPlans])

  const existingRoutine = routines.find((r) => r.id === id)

  // Load routine into draft store when found and not already loaded
  useEffect(() => {
    if (existingRoutine && routineId !== id) {
      loadFromRoutine(existingRoutine)
    }
  }, [existingRoutine, id, routineId, loadFromRoutine])

  const isSaveDisabled = !name.trim() || exercises.length === 0 || isSubmitting

  const handleSave = async () => {
    if (!id || isSaveDisabled) return

    setIsSubmitting(true)
    setErrorMessage(null)

    try {
      await updateRoutine({
        id,
        name: name.trim(),
        planId: planId || null,
        notes,
        exercises: draftExercisesToInput(exercises),
      })

      resetDraft()
      navigate('/routines')
    } catch (err) {
      setErrorMessage(errorOf(err))
      setIsSubmitting(false)
    }
  }

  const handleDelete = async () => {
    if (!id) return
    setIsSubmitting(true)
    try {
      await deleteRoutine(id)
      resetDraft()
      navigate('/routines')
    } catch (err) {
      setErrorMessage(errorOf(err))
      setIsSubmitting(false)
    }
  }

  const handleCancel = () => {
    resetDraft()
    navigate('/routines')
  }

  if (!existingRoutine && !routinesLoading) {
    return (
      <div className="py-12 text-center space-y-4">
        <p className="text-gray-400 text-sm">{t.builder.notFound}</p>
        <button
          type="button"
          onClick={() => navigate('/routines')}
          className="text-xs text-blue-500 hover:text-blue-400 underline"
        >
          {t.builder.backToRoutines}
        </button>
      </div>
    )
  }

  // A coach's routine is read-only for the athlete (RLS rejects the write anyway)
  if (existingRoutine && isAssignedByCoach(existingRoutine)) {
    return (
      <div className="py-12 text-center space-y-4">
        <p className="text-sm font-semibold text-white">{existingRoutine.name}</p>
        <p className="text-gray-400 text-sm">
          {t.builder.assignedBy(trainerBadgeLabel(existingRoutine, language) ?? '')}
        </p>
        <button
          type="button"
          onClick={() => navigate('/routines')}
          className="text-xs text-blue-500 hover:text-blue-400 underline"
        >
          {t.builder.backToRoutines}
        </button>
      </div>
    )
  }

  // Only plans the athlete wrote can hold their routines
  const ownPlans = plans.filter((p) => !isAssignedByCoach(p))

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex items-center justify-between border-b border-gray-800 pb-4">
        <button
          type="button"
          onClick={handleCancel}
          className="text-xs font-medium text-gray-400 hover:text-white"
        >
          {t.common.cancel}
        </button>
        <h1 className="text-base font-semibold text-white">{t.builder.editRoutine}</h1>
        <button
          type="button"
          disabled={isSaveDisabled}
          onClick={handleSave}
          className="text-xs font-semibold text-blue-500 hover:text-blue-400 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {isSubmitting ? t.common.saving : t.common.save}
        </button>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-red-900/50 bg-red-950/40 p-3 text-xs text-red-300">
          {errorMessage}
        </div>
      )}

      {/* Routine Name Input */}
      <div className="space-y-1.5">
        <label htmlFor="routine-name" className="text-xs font-medium text-gray-400">
          {t.builder.routineName}
        </label>
        <input
          id="routine-name"
          type="text"
          placeholder={t.builder.namePlaceholder}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-xl border border-gray-800 bg-gray-900/80 px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
        />
      </div>

      {/* Plan Assignment Dropdown */}
      {ownPlans.length > 0 && (
        <div className="space-y-1.5">
          <label htmlFor="plan-select" className="text-xs font-medium text-gray-400">
            {t.builder.planFolder}
          </label>
          <select
            id="plan-select"
            value={planId || ''}
            onChange={(e) => setPlanId(e.target.value || null)}
            className="w-full rounded-xl border border-gray-800 bg-gray-900/80 px-4 py-3 text-sm text-white focus:border-blue-500 focus:outline-none"
          >
            <option value="">{t.builder.noPlanIndividual}</option>
            {ownPlans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <RoutineNotesField value={notes} onChange={setNotes} />

      {/* Exercises Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            {t.builder.exercisesCount(exercises.length)}
          </h2>
        </div>

        {exercises.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-800 p-6 text-center">
            <p className="text-xs text-gray-500">{t.builder.noExercises}</p>
          </div>
        ) : (
          <RoutineExerciseList />
        )}

        {/* Add Exercise Button */}
        <button
          type="button"
          onClick={() => navigate('/exercises/pick?mode=routine')}
          className="w-full py-3 border-2 border-dashed border-gray-700 hover:border-gray-500 rounded-xl text-gray-300 font-medium flex items-center justify-center gap-2 transition-colors"
        >
          <svg className="w-4 h-4 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
          </svg>
          <span className="text-sm font-semibold text-blue-400">{t.builder.addExercise}</span>
        </button>
      </div>

      {/* Delete Routine Action */}
      <div className="pt-6 border-t border-gray-800">
        {showDeleteConfirm ? (
          <div className="rounded-xl border border-red-900/50 bg-red-950/20 p-4 space-y-3">
            <p className="text-xs text-red-300">
              {t.builder.deleteConfirm(name)}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleDelete}
                className="flex-1 rounded-xl bg-red-600 py-2.5 text-xs font-semibold text-white hover:bg-red-500 transition"
              >
                {t.builder.confirmDelete}
              </button>
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 rounded-xl bg-gray-800 py-2.5 text-xs font-medium text-gray-300 hover:bg-gray-700 hover:text-white transition"
              >
                {t.common.cancel}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowDeleteConfirm(true)}
            className="w-full py-3 rounded-xl border border-red-900/40 text-red-400 hover:bg-red-950/30 text-xs font-semibold transition"
          >
            {t.builder.deleteRoutine}
          </button>
        )}
      </div>
    </div>
  )
}
