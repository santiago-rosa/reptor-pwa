import type { WorkoutSession } from '@/domain/entities/WorkoutSession'
import { formatSessionDate } from './SessionSummaryCard'
import { useLanguage, useT } from '../i18n/useT'

/**
 * "Edited" under a workout's title when the athlete changed it after finishing (P24.5). It says
 * "after review" when a coach had already reviewed it, so the coach knows to look again.
 */
export function EditedMarker({ session }: { session: Pick<WorkoutSession, 'editedAt' | 'reviewedAt'> }) {
  const t = useT()
  const language = useLanguage()
  if (!session.editedAt) return null
  const edited = new Date(session.editedAt).getTime()
  const reviewed = session.reviewedAt ? new Date(session.reviewedAt).getTime() : null
  const afterReview = reviewed !== null && edited > reviewed
  return (
    <p className={`text-xs ${afterReview ? 'text-amber-300' : 'text-gray-500'}`}>
      {afterReview ? t.edited.afterReview : t.edited.edited} · {formatSessionDate(session.editedAt, language)}
    </p>
  )
}
