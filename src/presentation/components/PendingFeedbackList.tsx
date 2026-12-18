import { Link } from 'react-router-dom'
import { PENDING_REVIEW_DAYS, type PendingReview } from '@/domain/entities/PendingReview'
import type { TrainerClient } from '@/domain/entities/TrainerClient'
import { FeelingBadge } from './SessionFeeling'
import { clientDisplayName, formatLastWorkout } from '../utils/clientRoster'
import { clientSessionPath } from '../utils/clientDetail'
import { useLanguage, useT } from '../i18n/useT'

interface PendingFeedbackListProps {
  items: PendingReview[]
  /** Trainer Mode's roster, for names; a gym passes `nameOf` and `sessionPath` instead (P36.7a) */
  clients?: TrainerClient[]
  nameOf?: (athleteId: string) => string
  sessionPath?: (athleteId: string, sessionId: string) => string
  /** Defaults to the current time (for tests) */
  now?: Date
}

/**
 * Trainer Mode (P30.2) and a gym's overview (P36.7a): recent finished workouts nobody has reviewed
 * yet, newest first. Each opens the session page, where the coach leaves feedback or marks it reviewed.
 */
export function PendingFeedbackList({ items, clients = [], nameOf: nameOfProp, sessionPath = clientSessionPath, now }: PendingFeedbackListProps) {
  const t = useT()
  const language = useLanguage()
  if (items.length === 0) return null

  const nameOf = (clientId: string) => {
    if (nameOfProp) return nameOfProp(clientId)
    const link = clients.find((c) => c.clientId === clientId)
    return link ? clientDisplayName(link, language) : t.profileMenu.fallbackName
  }

  return (
    <section aria-labelledby="pending-feedback-title" className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="pending-feedback-title" className="text-base font-semibold text-fg">
          {t.pendingFeedback.title} <span className="text-sm font-medium text-warning">{items.length}</span>
        </h2>
      </div>
      <p className="mb-3 text-xs text-muted">{t.pendingFeedback.subtitle(PENDING_REVIEW_DAYS)}</p>
      <ul className="divide-y divide-line/80">
        {items.map((item) => {
          const client = nameOf(item.clientId)
          const workout = item.title || t.history.untitled
          const when = formatLastWorkout(item.startedAt, now, language)
          return (
            <li key={item.sessionId}>
              <Link
                to={sessionPath(item.clientId, item.sessionId)}
                aria-label={t.pendingFeedback.openLabel(workout, client, when)}
                className="flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 hover:bg-surface/60"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-fg">{client}</span>
                  <span className="block truncate text-xs text-muted">{workout}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <FeelingBadge session={item} />
                  <span className="text-xs text-subtle">{when}</span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
