import { useState } from 'react'
import {
  EQUIPMENT_OPTIONS,
  EXERCISE_NAME_MAX_LENGTH,
  MUSCLE_GROUP_OPTIONS,
  type Exercise,
} from '@/domain/entities/Exercise'
import type { CreateExerciseInput } from '@/domain/usecases/CreateExercise'
import { useErrorText, useT } from '../i18n/useT'

interface CreateExerciseModalProps {
  /** Prefilled from the picker's search */
  initialName: string
  onCreate: (input: CreateExerciseInput) => Promise<Exercise>
  onCreated: (exercise: Exercise) => void
  onClose: () => void
}

const fieldClass =
  'w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors'

/** Create a custom exercise when the catalog doesn't have it (P23.2). Mounted only while open. */
export function CreateExerciseModal({ initialName, onCreate, onCreated, onClose }: CreateExerciseModalProps) {
  const t = useT()
  const errorOf = useErrorText()
  const [name, setName] = useState(initialName.trim())
  const [muscleGroup, setMuscleGroup] = useState('')
  const [equipment, setEquipment] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canSave = name.trim() !== '' && muscleGroup !== '' && equipment !== '' && !saving

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSave) return
    setSaving(true)
    setError(null)
    try {
      onCreated(await onCreate({ name, muscleGroup, equipment }))
    } catch (err) {
      const message = errorOf(err)
      setError(
        typeof navigator !== 'undefined' && !navigator.onLine
          ? t.createExercise.offline
          : message
      )
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-exercise-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-gray-800 bg-gray-900 p-4 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-800 pb-2.5">
          <div>
            <h3 id="create-exercise-title" className="text-sm font-bold text-white">
              {t.createExercise.title}
            </h3>
            <p className="text-[11px] text-gray-400">{t.createExercise.visibility}</p>
          </div>
          <button
            type="button"
            aria-label={t.common.close}
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-800 hover:text-white transition"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-gray-300">{t.createExercise.name}</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={EXERCISE_NAME_MAX_LENGTH}
            placeholder={t.createExercise.namePlaceholder}
            autoFocus
            className={fieldClass}
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-gray-300">{t.createExercise.muscleGroup}</span>
          <select value={muscleGroup} onChange={(e) => setMuscleGroup(e.target.value)} className={fieldClass}>
            <option value="" disabled>
              {t.createExercise.choose}
            </option>
            {MUSCLE_GROUP_OPTIONS.map((g) => (
              <option key={g.value} value={g.value}>
                {t.muscleGroups[g.value] ?? g.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-gray-300">{t.createExercise.equipment}</span>
          <select value={equipment} onChange={(e) => setEquipment(e.target.value)} className={fieldClass}>
            <option value="" disabled>
              {t.createExercise.choose}
            </option>
            {EQUIPMENT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {t.equipment[o.value] ?? o.label}
              </option>
            ))}
          </select>
        </label>

        {error && (
          <p role="alert" className="p-3 bg-red-950/40 border border-red-800 rounded-xl text-red-300 text-xs">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={!canSave}
          className={`w-full py-3 rounded-xl font-semibold text-sm transition-all ${
            canSave ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-gray-800 text-gray-500 cursor-not-allowed'
          }`}
        >
          {saving ? t.createExercise.creating : t.createExercise.createAndSelect}
        </button>
      </form>
    </div>
  )
}
