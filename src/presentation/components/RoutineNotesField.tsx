import { ROUTINE_NOTES_MAX } from '@/domain/entities/Routine'
import { useT } from '../i18n/useT'

interface RoutineNotesFieldProps {
  value: string
  onChange: (notes: string) => void
}

/** Coaching notes for the whole routine (P20.1), shown at the top of the workout. */
export function RoutineNotesField({ value, onChange }: RoutineNotesFieldProps) {
  const t = useT()
  return (
    <div className="space-y-1.5">
      <label htmlFor="routine-notes" className="text-xs font-medium text-gray-400">
        {t.builder.notesLabel}
      </label>
      <textarea
        id="routine-notes"
        rows={2}
        maxLength={ROUTINE_NOTES_MAX}
        placeholder={t.builder.notesPlaceholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full resize-y rounded-xl border border-gray-800 bg-gray-900/80 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
      />
    </div>
  )
}
