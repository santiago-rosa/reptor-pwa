import { Fragment, useState } from 'react'
import {
  FEELING_NOTE_MAX,
  SESSION_TITLE_MAX,
  type SessionExercise,
  type WorkoutSession,
} from '@/domain/entities/WorkoutSession'
import { addSetTo, removeLastSetFrom, toggleSetLoggedIn, updateNotesIn, updateSetIn } from '@/domain/entities/SessionSets'
import { supersetLabels, supersetSegments } from '@/domain/entities/Superset'
import { SessionExerciseCard } from './SessionExerciseCard'
import { SupersetGroup } from './Superset'
import { FeelingFaces } from './SessionFeeling'
import { useT } from '../i18n/useT'

interface SessionEditFormProps {
  session: WorkoutSession
  isSaving: boolean
  error: string | null
  onSave: (edited: WorkoutSession) => void
  onCancel: () => void
}

/**
 * Edit a finished workout (P24.5): title, each exercise's sets and note (with the same card as
 * the live workout), and "How did you feel?". Exercises themselves can't be added or removed.
 */
export function SessionEditForm({ session, isSaving, error, onSave, onCancel }: SessionEditFormProps) {
  const t = useT()
  const [draft, setDraft] = useState<WorkoutSession>(session)
  const exercises = draft.exercises
  const labels = supersetLabels(exercises)
  const changeExercises = (change: (exercises: SessionExercise[]) => SessionExercise[]) =>
    setDraft((d) => ({ ...d, exercises: change(d.exercises) }))

  const card = (index: number) => {
    const ex = exercises[index]!
    return (
      <SessionExerciseCard
        exercise={ex}
        supersetLabel={labels[index] ?? undefined}
        onUpdateSet={(setNumber, data) => changeExercises((list) => updateSetIn(list, ex.exerciseId, setNumber, data))}
        onToggleSetLogged={(setNumber) => changeExercises((list) => toggleSetLoggedIn(list, ex.exerciseId, setNumber))}
        onAddSet={() => changeExercises((list) => addSetTo(list, ex.exerciseId, crypto.randomUUID()))}
        onRemoveLastSet={() => changeExercises((list) => removeLastSetFrom(list, ex.exerciseId))}
        onUpdateNotes={(notes) => changeExercises((list) => updateNotesIn(list, ex.exerciseId, notes))}
      />
    )
  }

  return (
    <form
      aria-label={t.sessionEdit.label}
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault()
        onSave(draft)
      }}
    >
      <div className="space-y-1.5">
        <label htmlFor="edit-title" className="text-xs font-medium uppercase tracking-wider text-gray-400">
          {t.sessionEdit.name}
        </label>
        <input
          id="edit-title"
          value={draft.title}
          maxLength={SESSION_TITLE_MAX}
          onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
          className="w-full rounded-xl border border-gray-800 bg-gray-950 px-3 py-2.5 text-base font-semibold text-white focus:border-blue-500 focus:outline-none"
        />
      </div>

      <div className="space-y-3">
        {supersetSegments(exercises).map((segment) =>
          segment.kind === 'single' ? (
            <Fragment key={exercises[segment.index]!.id || segment.index}>{card(segment.index)}</Fragment>
          ) : (
            <SupersetGroup key={exercises[segment.indices[0]!]!.id || segment.indices[0]} letter={segment.letter}>
              <div className="space-y-2">
                {segment.indices.map((index) => (
                  <Fragment key={exercises[index]!.id || index}>{card(index)}</Fragment>
                ))}
              </div>
            </SupersetGroup>
          )
        )}
      </div>

      <section aria-label={t.feeling.question} className="space-y-3 rounded-2xl border border-gray-800 bg-gray-900/60 p-4">
        <h2 className="text-sm font-semibold text-white">{t.feeling.question}</h2>
        <FeelingFaces value={draft.feeling ?? null} onChange={(feeling) => setDraft((d) => ({ ...d, feeling }))} />
        <textarea
          value={draft.feelingNote ?? ''}
          onChange={(e) => setDraft((d) => ({ ...d, feelingNote: e.target.value }))}
          maxLength={FEELING_NOTE_MAX}
          rows={2}
          aria-label={t.feeling.noteLabel}
          placeholder={t.feeling.notePlaceholder}
          className="w-full resize-none rounded-xl border border-gray-800 bg-gray-950 px-3 py-2 text-sm text-white placeholder:text-gray-600 focus:border-blue-500 focus:outline-none"
        />
      </section>

      {error && (
        <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </p>
      )}

      <div className="sticky bottom-[calc(0.5rem+env(safe-area-inset-bottom))] flex gap-2 rounded-2xl bg-gray-950/90 py-2 backdrop-blur">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSaving}
          className="flex-1 rounded-xl bg-gray-800 py-3 text-sm font-medium text-gray-300 hover:bg-gray-700 hover:text-white transition disabled:opacity-50"
        >
          {t.common.cancel}
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="flex-1 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-500 transition disabled:opacity-50"
        >
          {isSaving ? t.sessionEdit.savingEllipsis : t.sessionEdit.saveChanges}
        </button>
      </div>
    </form>
  )
}
