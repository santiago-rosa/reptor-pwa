interface CoachingNoteProps {
  notes: string
  /** Screen-reader label, e.g. "Routine notes" or "Coaching cue" */
  label: string
}

/** A routine's coaching notes or an exercise cue on the workout screen (P20.1). Scales with text size. */
export function CoachingNote({ notes, label }: CoachingNoteProps) {
  return (
    <div
      role="note"
      aria-label={label}
      className="flex gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-warning-strong"
    >
      <svg aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h6m-9 8l3-3h11a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v9a2 2 0 002 2h1" />
      </svg>
      <p className="ts-xs min-w-0 whitespace-pre-line break-words">{notes}</p>
    </div>
  )
}
