import { useState } from 'react'
import { SESSION_FEEDBACK_MAX, type SessionReview, type WorkoutSession } from '@/domain/entities/WorkoutSession'
import { useErrorText, useLanguage, useT } from '../i18n/useT'
import { formatDate } from '../i18n/format'
import type { Language } from '../i18n/languages'

const formatReviewDate = (value: string | Date, language: Language) =>
  formatDate(value, language, { month: 'short', day: 'numeric' })

/** "Reviewed" (or "Coach feedback" when there's feedback but no review mark) for a workout (P20.2). */
export function ReviewBadge({ session }: { session: Pick<WorkoutSession, 'reviewedAt' | 'trainerFeedback'> }) {
  const t = useT()
  if (!session.reviewedAt && !session.trainerFeedback) return null
  return (
    <span
      data-testid="review-badge"
      className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300"
    >
      <svg aria-hidden="true" className="h-2.5 w-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
      </svg>
      {session.reviewedAt ? t.review.reviewed : t.review.coachFeedback}
    </span>
  )
}

/** The coach's feedback on a workout, as the athlete (or an ex-coach) reads it. */
export function TrainerFeedbackCard({ session }: { session: WorkoutSession }) {
  const t = useT()
  if (!session.trainerFeedback) return null
  return (
    <section
      aria-label={t.review.coachFeedback}
      className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4 space-y-1.5"
    >
      <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
        {t.review.feedbackFrom(session.reviewerName ?? t.review.yourCoach)}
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
  const errorOf = useErrorText()
  const t = useT()
  const language = useLanguage()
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
      setError(errorOf(err))
    } finally {
      setSaving(false)
    }
  }

  if (!session.finishedAt) {
    return (
      <p className="rounded-xl border border-gray-800 bg-gray-900/60 p-3 text-xs text-gray-400">
        {t.review.notFinished(clientName)}
      </p>
    )
  }

  return (
    <section aria-label={t.review.panel} className="space-y-3 rounded-2xl border border-gray-800 bg-gray-900/60 p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-white">{t.review.yourFeedback}</h2>
        {reviewed && session.reviewedAt && (
          <span className="text-xs text-emerald-300">{t.review.reviewedOn(formatReviewDate(session.reviewedAt, language))}</span>
        )}
      </div>
      <label htmlFor="session-feedback" className="sr-only">
        {t.review.feedbackFor(clientName)}
      </label>
      <textarea
        id="session-feedback"
        rows={3}
        maxLength={SESSION_FEEDBACK_MAX}
        placeholder={t.review.placeholder(clientName)}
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
          onClick={() => void run({ feedback, reviewed: true }, feedback.trim() ? t.review.savedAndReviewed : t.review.markedReviewed)}
          className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {feedback.trim() ? (reviewed ? t.review.saveFeedback : t.review.saveAndMark) : t.review.markReviewed}
        </button>
        {reviewed && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void run({ feedback: session.trainerFeedback ?? null, reviewed: false }, t.review.unmarked)}
            className="rounded-xl border border-gray-700 px-4 py-2 text-sm font-semibold text-gray-300 hover:bg-white/5 disabled:opacity-40"
          >
            {t.review.unmark}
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
