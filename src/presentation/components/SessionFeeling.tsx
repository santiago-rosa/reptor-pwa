import { useState } from 'react'
import { FEELING_NOTE_MAX, type SessionFeeling, type WorkoutSession } from '@/domain/entities/WorkoutSession'
import { feelingOption, feelingOptions } from '../utils/feeling'
import { useLanguage, useT } from '../i18n/useT'

interface FeelingPickerModalProps {
  isOpen: boolean
  isSaving?: boolean
  initialFeeling?: SessionFeeling | null
  initialNote?: string | null
  /** Called with the rating (or null to skip) and the note */
  onFinish: (feeling: SessionFeeling | null, note: string) => void
  onBack: () => void
}

/** Bottom sheet shown when finishing a workout: rate how it felt, optionally add a note, or skip (P24.4). */
export function FeelingPickerModal({ isOpen, isSaving = false, initialFeeling = null, initialNote = null, onFinish, onBack }: FeelingPickerModalProps) {
  const t = useT()
  const [feeling, setFeeling] = useState<SessionFeeling | null>(initialFeeling)
  const [note, setNote] = useState(initialNote ?? '')
  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={onBack}
      role="dialog"
      aria-modal="true"
      aria-label={t.feeling.question}
    >
      <div
        className="w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-line bg-surface p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-1 text-center">
          <h3 className="text-base font-bold text-fg">{t.feeling.question}</h3>
          <p className="text-xs text-muted">{t.feeling.help}</p>
        </div>

        <FeelingFaces value={feeling} onChange={setFeeling} />

        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={FEELING_NOTE_MAX}
          rows={2}
          aria-label={t.feeling.noteLabel}
          placeholder={t.feeling.notePlaceholder}
          className="w-full resize-none rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-fg placeholder:text-faint focus:border-blue-500 focus:outline-none"
        />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            disabled={isSaving}
            className="rounded-xl bg-raised px-4 py-2.5 text-xs font-medium text-tertiary hover:bg-strong hover:text-fg transition disabled:opacity-50"
          >
            {t.common.back}
          </button>
          <button
            type="button"
            onClick={() => onFinish(null, '')}
            disabled={isSaving}
            className="flex-1 rounded-xl bg-raised py-2.5 text-xs font-medium text-tertiary hover:bg-strong hover:text-fg transition disabled:opacity-50"
          >
            {t.feeling.skip}
          </button>
          <button
            type="button"
            onClick={() => onFinish(feeling, note)}
            disabled={isSaving || (!feeling && !note.trim())}
            className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 transition disabled:opacity-50"
          >
            {isSaving ? t.feeling.savingEllipsis : t.common.save}
          </button>
        </div>
      </div>
    </div>
  )
}

/** The five faces as a radio group; tapping the selected face again clears it (P24.4, reused by P24.5) */
export function FeelingFaces({ value, onChange }: { value: SessionFeeling | null; onChange: (feeling: SessionFeeling | null) => void }) {
  const t = useT()
  const language = useLanguage()
  return (
    <div className="flex justify-between gap-1" role="radiogroup" aria-label={t.feeling.question}>
      {feelingOptions(language).map((option) => {
        const selected = value === option.value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={option.label}
            onClick={() => onChange(selected ? null : option.value)}
            className={`flex flex-1 flex-col items-center gap-1 rounded-xl border py-2 transition ${
              selected ? 'border-blue-500 bg-blue-500/15' : 'border-transparent hover:bg-raised'
            }`}
          >
            <span className={`text-3xl transition ${value && !selected ? 'opacity-40 grayscale' : ''}`} aria-hidden="true">
              {option.emoji}
            </span>
            <span className={`text-[11px] font-medium ${selected ? 'text-blue-300' : 'text-muted'}`}>{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Compact face for history cards; nothing when not rated */
export function FeelingBadge({ session }: { session: Pick<WorkoutSession, 'feeling'> }) {
  const t = useT()
  const language = useLanguage()
  const option = feelingOption(session.feeling, language)
  if (!option) return null
  return (
    <span role="img" aria-label={t.feeling.felt(option.label)} title={t.feeling.felt(option.label)} className="text-base leading-none">
      {option.emoji}
    </span>
  )
}

/** "How it felt" box on the workout detail (athlete and coach); nothing when not rated */
export function FeelingCard({ session }: { session: Pick<WorkoutSession, 'feeling' | 'feelingNote'> }) {
  const t = useT()
  const language = useLanguage()
  const option = feelingOption(session.feeling, language)
  const note = session.feelingNote?.trim()
  if (!option && !note) return null
  return (
    <section aria-label={t.feeling.howItFelt} className="flex items-start gap-3 rounded-2xl border border-line bg-surface/60 p-3">
      {option && (
        <span className="text-3xl leading-none" aria-hidden="true">
          {option.emoji}
        </span>
      )}
      <div className="min-w-0 space-y-0.5">
        <p className="text-[11px] font-medium uppercase tracking-wider text-muted">{t.feeling.howItFelt}</p>
        {option && <p className="text-sm font-semibold text-fg">{option.label}</p>}
        {note && <p className="whitespace-pre-wrap break-words text-xs text-tertiary">{note}</p>}
      </div>
    </section>
  )
}
