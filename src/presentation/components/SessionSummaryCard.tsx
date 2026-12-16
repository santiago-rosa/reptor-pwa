import type React from 'react'
import { ReviewBadge } from './SessionReview'
import { FeelingBadge } from './SessionFeeling'
import { workingVolume, type WorkoutSession } from '@/domain/entities/WorkoutSession'
import { useLanguage, useT } from '../i18n/useT'
import { localizedExerciseName } from '../i18n/exerciseName'
import { LOCALE_TAG, type Language } from '../i18n/languages'
import { formatNumber } from '../i18n/format'

interface SessionSummaryCardProps {
  session: WorkoutSession
  isPendingSync?: boolean
  onClick?: () => void
}

export function formatSessionDate(dateInput: string | Date, language: Language = 'en'): string {
  try {
    const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput
    if (isNaN(date.getTime())) return String(dateInput)

    return new Intl.DateTimeFormat(LOCALE_TAG[language], {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(date)
  } catch {
    return String(dateInput)
  }
}

export function calculateSessionDuration(
  startedAt: string | Date,
  finishedAt?: string | Date | null
): string {
  if (!finishedAt) return '—'

  const startMs = new Date(startedAt).getTime()
  const finishMs = new Date(finishedAt).getTime()

  if (isNaN(startMs) || isNaN(finishMs) || finishMs < startMs) return '—'

  const diffMinutes = Math.round((finishMs - startMs) / (1000 * 60))
  if (diffMinutes < 1) return '< 1m'
  if (diffMinutes >= 60) {
    const hours = Math.floor(diffMinutes / 60)
    const mins = diffMinutes % 60
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
  }
  return `${diffMinutes}m`
}

export function calculateSessionMetrics(session: WorkoutSession): {
  totalSets: number
  totalVolumeKg: number
} {
  let completedSetsCount = 0
  let totalSetsCount = 0
  let totalVolumeKg = 0

  for (const ex of session.exercises) {
    for (const set of ex.sets) {
      totalSetsCount++
      if (set.isCompleted) completedSetsCount++
    }
    // Warm-ups are sets you did, but they don't count toward volume (P24.1)
    totalVolumeKg += workingVolume(ex.sets)
  }

  // If user didn't mark sets as completed, fallback to all sets count
  const totalSets = completedSetsCount > 0 ? completedSetsCount : totalSetsCount
  return {
    totalSets,
    totalVolumeKg: Math.round(totalVolumeKg),
  }
}

export function SessionSummaryCard({ session, isPendingSync = false, onClick }: SessionSummaryCardProps) {
  const language = useLanguage()
  const t = useT()
  const formattedDate = formatSessionDate(session.startedAt, language)
  const duration = calculateSessionDuration(session.startedAt, session.finishedAt)
  const { totalSets, totalVolumeKg } = calculateSessionMetrics(session)
  const interactive = Boolean(onClick)

  const exerciseNames = session.exercises
    .map((e) => localizedExerciseName({ name: e.exerciseName, nameEs: e.exerciseNameEs }, language))
    .filter((name): name is string => Boolean(name && name.trim()))

  return (
    <div
      {...(onClick && {
        onClick,
        role: 'button',
        tabIndex: 0,
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onClick()
          }
        },
      })}
      className={`group relative flex flex-col gap-3 rounded-2xl border border-line bg-surface/60 p-4 transition-all ${
        interactive
          ? 'hover:border-line-strong hover:bg-surface cursor-pointer active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-blue-500/50'
          : ''
      }`}
    >
      {/* Top Header: Title & Date */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <span className="text-[11px] font-medium tracking-wide uppercase text-subtle">
            {formattedDate}
          </span>
          <h3 className={`text-base font-bold text-fg truncate transition-colors ${interactive ? 'group-hover:text-blue-400' : ''}`}>
            {session.title || t.history.untitled}
          </h3>
        </div>

        <div className="flex items-center gap-2 shrink-0 text-muted group-hover:text-secondary transition-colors">
          <FeelingBadge session={session} />
          <ReviewBadge session={session} />
          {isPendingSync && (
            <span className="inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
              {t.history.pendingSync}
            </span>
          )}
          {interactive && (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          )}
        </div>
      </div>

      {/* Metrics Row: Duration, Sets, Volume */}
      <div className="flex items-center gap-4 text-xs">
        <div className="flex items-center gap-1.5 text-tertiary">
          <svg className="w-3.5 h-3.5 text-subtle" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="font-semibold text-fg">{duration}</span>
        </div>

        <div className="h-3 w-px bg-raised" />

        <div className="flex items-center gap-1.5 text-tertiary">
          <span className="text-subtle font-medium">{t.history.sets}</span>
          <span className="font-semibold text-fg">{totalSets}</span>
        </div>

        {totalVolumeKg > 0 && (
          <>
            <div className="h-3 w-px bg-raised" />
            <div className="flex items-center gap-1.5 text-tertiary">
              <span className="text-subtle font-medium">{t.history.vol}</span>
              <span className="font-semibold text-fg">{formatNumber(totalVolumeKg, language)} kg</span>
            </div>
          </>
        )}
      </div>

      {/* Exercise Names List Preview */}
      {exerciseNames.length > 0 && (
        <div className="pt-1 text-xs text-muted truncate">
          {exerciseNames.slice(0, 4).join(', ')}
          {exerciseNames.length > 4 && t.history.more(exerciseNames.length - 4)}
        </div>
      )}
    </div>
  )
}
