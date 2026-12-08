import { useState } from 'react'
import { SESSION_FEEDBACK_MAX, type SessionReview, type WorkoutSession } from '@/domain/entities/WorkoutSession'

const formatReviewDate = (value: string | Date) =>
  new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

/** "Reviewed" (or "Coach feedback" when there's feedback but no review mark) for a workout (P20.2). */
export function ReviewBadge({ session }: { session: Pick<WorkoutSession, 'reviewedAt' | 'trainerFeedback'> }) {
  if (!session.reviewedAt && !session.trainerFeedback) return null
  return (
    <span
      data-testid="review-badge"
      className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300"
    >
      <svg aria-hidden="true" className="h-2.5 w-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
      </svg>
      {session.reviewedAt ? 'Reviewed' : 'Coach feedback'}
    </span>
  )
}

/** The coach's feedback on a workout, as the athlete (or an ex-coach) reads it. */
export function TrainerFeedbackCard({ session }: { session: WorkoutSession }) {
  if (!session.trainerFeedback) return null
  return (
    <section
      aria-label="Coach feedback"
      className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4 space-y-1.5"
    >
      <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
        Feedback from {session.reviewerName ?? 'your coach'}
      </p>
      <p className="whitespace-pre-line break-words text-sm text-gray-100">{session.trainerFeedback}</p>
    </section>
  )
}

interface SessionReviewPanelProps {
  session: WorkoutSession
  clientName: string
  onReview: (review: { feedback: string | null; reviewed: boolean }) => Promise<SessionReview>
}

/** The coach's side (P20.2): write feedback and mark the workout reviewed. */
export function SessionReviewPanel({ session, clientName, onReview }: SessionReviewPanelProps) {
  const [feedback, setFeedback] = useState(session.trainerFeedback ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedMessage, setSavedMessage] = useState<string | null>(null)
  const reviewed = Boolean(session.reviewedAt)
  const unchanged = feedback.trim() === (session.trainerFeedback ?? '')

  const run = async (review: { feedback: string | null; reviewed: boolean }, message: string) => {
    setSaving(true)
    setError(null)
    setSavedMessage(null)
    try {
      await onReview(review)
      setSavedMessage(message)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the review')
    } finally {
      setSaving(false)
    }
  }

  if (!session.finishedAt) {
    return (
      <p className="rounded-xl border border-gray-800 bg-gray-900/60 p-3 text-xs text-gray-400">
        This workout isn't finished yet. You can review it once {clientName} finishes it.
      </p>
    )
  }

  return (
    <section aria-label="Review this workout" className="space-y-3 rounded-2xl border border-gray-800 bg-gray-900/60 p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-white">Your feedback</h2>
        {reviewed && session.reviewedAt && (
          <span className="text-xs text-emerald-300">Reviewed {formatReviewDate(session.reviewedAt)}</span>
        )}
      </div>
      <label htmlFor="session-feedback" className="sr-only">
        Feedback for {clientName}
      </label>
      <textarea
        id="session-feedback"
        rows={3}
        maxLength={SESSION_FEEDBACK_MAX}
        placeholder={`What should ${clientName} keep or change next time?`}
        value={feedback}
        onChange={(e) => {
          setFeedback(e.target.value)
          setSavedMessage(null)
        }}
        className="w-full resize-y rounded-xl border border-gray-800 bg-gray-950 px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
      />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={saving || (unchanged && reviewed)}
          onClick={() => void run({ feedback, reviewed: true }, feedback.trim() ? 'Feedback saved and marked as reviewed.' : 'Marked as reviewed.')}
          className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {feedback.trim() ? (reviewed ? 'Save feedback' : 'Save & mark reviewed') : 'Mark as reviewed'}
        </button>
        {reviewed && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void run({ feedback: session.trainerFeedback ?? null, reviewed: false }, 'No longer marked as reviewed.')}
            className="rounded-xl border border-gray-700 px-4 py-2 text-sm font-semibold text-gray-300 hover:bg-white/5 disabled:opacity-40"
          >
            Unmark reviewed
          </button>
        )}
      </div>
      {savedMessage && <p role="status" className="text-xs text-emerald-300">{savedMessage}</p>}
      {error && (
        <p role="alert" className="text-xs text-red-400">
          {error}
        </p>
      )}
    </section>
  )
}
