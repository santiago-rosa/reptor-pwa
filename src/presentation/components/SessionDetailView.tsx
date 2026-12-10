import { Fragment, type ReactNode } from 'react'
import { formatDuration, isTimedExercise, isTimedSet, setTypeOf, workingVolume, type WorkoutSession } from '@/domain/entities/WorkoutSession'
import { setTypeOption } from '../utils/setType'
import { supersetSegments } from '@/domain/entities/Superset'
import { SupersetBadge, SupersetGroup } from './Superset'
import { FeelingCard } from './SessionFeeling'
import { EditedMarker } from './EditedMarker'
import { formatSessionDate, calculateSessionDuration, calculateSessionMetrics } from './SessionSummaryCard'
import { useExerciseName, useLanguage, useT } from '../i18n/useT'
import { formatNumber } from '../i18n/format'

interface SessionDetailViewProps {
  session: WorkoutSession
  /** Shown next to the date (e.g. a "Pending sync" or "Read-only" badge) */
  badge?: ReactNode
  /** Shown between the title and the metrics (e.g. "Save as routine") */
  actions?: ReactNode
}

/**
 * Read-only breakdown of one logged workout: title, duration / sets / volume, and every
 * set's type, weight, reps, RPE and status (warm-ups don't count toward volume), plus the
 * athlete's note on each exercise (P24.3). Shared by the athlete's /history/:id and the
 * trainer's client session view (P19.2), so both always show the same numbers.
 */
export function SessionDetailView({ session, badge, actions }: SessionDetailViewProps) {
  const t = useT()
  const language = useLanguage()
  const nameOf = useExerciseName()
  const formattedDate = formatSessionDate(session.startedAt, language)
  const duration = calculateSessionDuration(session.startedAt, session.finishedAt)
  const { totalSets, totalVolumeKg } = calculateSessionMetrics(session)

  const renderExercise = (exercise: (typeof session.exercises)[number], exIndex: number, supersetLabel?: string) => {
    const exerciseVolume = workingVolume(exercise.sets)

    return (
      <div key={exercise.id || exIndex} className="overflow-hidden rounded-2xl border border-gray-800 bg-gray-900/60">
        {/* Exercise Header */}
        <div className="flex items-start justify-between gap-2 border-b border-gray-800/80 px-4 py-3 bg-gray-950/40">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-500/10 text-xs font-bold text-blue-400">
              {exIndex + 1}
            </span>
            {supersetLabel && <SupersetBadge label={supersetLabel} />}
            <h3 className="min-w-0 break-words pt-0.5 font-bold text-white text-sm">{nameOf(exercise)}</h3>
          </div>
          {exerciseVolume > 0 && (
            <span className="pt-1 text-xs font-semibold text-gray-400 shrink-0">{formatNumber(exerciseVolume, language)} kg</span>
          )}
        </div>

        {/* The athlete's own note (P24.3), shown to them and to their coach */}
        {exercise.athleteNotes && (
          <div role="note" aria-label={t.sessionDetail.athleteNote} className="mx-3 mt-3 flex gap-2 rounded-xl border border-blue-500/20 bg-blue-500/10 px-3 py-2 text-xs text-blue-100">
            <svg aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
            <p className="min-w-0 whitespace-pre-line break-words">{exercise.athleteNotes}</p>
          </div>
        )}

        {/* Sets Table */}
        <div className="p-3">
          <div className="grid grid-cols-12 gap-2 pb-2 text-[11px] font-semibold text-gray-500 uppercase tracking-wider px-2">
            <div className="col-span-2">{t.sessionDetail.set}</div>
            <div className="col-span-3 text-center">{t.sessionDetail.weight}</div>
            <div className="col-span-3 text-center">{isTimedExercise(exercise) ? t.sessionDetail.time : t.sessionDetail.reps}</div>
            <div className="col-span-2 text-center">{t.sessionDetail.rpe}</div>
            <div className="col-span-2 text-right">{t.sessionDetail.status}</div>
          </div>

          <div className="space-y-1.5">
            {exercise.sets.map((set) => {
              const type = setTypeOption(setTypeOf(set))
              return (
              <div
                key={set.id}
                className={`grid grid-cols-12 items-center gap-2 rounded-xl px-2 py-2 text-xs transition-colors ${
                  set.isCompleted ? 'bg-gray-950/60 text-white' : 'bg-gray-950/20 text-gray-500'
                }`}
              >
                <div className="col-span-2 flex items-center gap-1 font-bold text-gray-400">
                  <span>#{set.setNumber}</span>
                  {type.short && (
                    <span
                      data-testid={`set-type-${set.setNumber}`}
                      title={type.label}
                      className={`inline-flex items-center rounded-md border px-1 text-[10px] font-bold ${type.badgeColor}`}
                    >
                      {type.short}
                      <span className="sr-only"> {type.label}</span>
                    </span>
                  )}
                </div>
                <div className="col-span-3 text-center font-semibold text-white">
                  {set.weightKg ?? 0} <span className="text-[10px] text-gray-400 font-normal">{t.sessionDetail.kg}</span>
                </div>
                <div className="col-span-3 text-center font-semibold text-white">
                  {isTimedSet(set) ? (
                    formatDuration(set.durationSeconds ?? 0)
                  ) : (
                    <>
                      {set.reps ?? 0} <span className="text-[10px] text-gray-400 font-normal">{t.sessionDetail.repsUnit}</span>
                    </>
                  )}
                </div>
                <div className="col-span-2 text-center font-semibold">
                  {set.rpe != null ? (
                    <span className="inline-flex items-center rounded-md bg-blue-500/15 border border-blue-500/30 px-1.5 py-0.5 text-[10px] font-bold text-blue-300">
                      {set.rpe}
                    </span>
                  ) : (
                    <span className="text-gray-600">—</span>
                  )}
                </div>
                <div className="col-span-2 flex justify-end">
                  {set.isCompleted ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                      <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                      {t.sessionDetail.done}
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-gray-800 px-2 py-0.5 text-[10px] font-medium text-gray-500">
                      {t.sessionDetail.skipped}
                    </span>
                  )}
                </div>
              </div>
              )
            })}
          </div>
        </div>
      </div>
    )
  }

  return (
    <>
      {/* Header Info */}
      <header className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium uppercase tracking-wider text-blue-400">{formattedDate}</span>
          {badge}
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white">{session.title || t.history.untitled}</h1>
        <EditedMarker session={session} />
      </header>

      {actions}

      {/* Summary Metrics Grid */}
      <div className="grid grid-cols-3 gap-3">
        <div className="flex flex-col items-center justify-center rounded-2xl border border-gray-800 bg-gray-900/60 p-3 text-center">
          <span className="text-[11px] font-medium text-gray-400">{t.sessionDetail.duration}</span>
          <span className="mt-1 text-base font-bold text-white">{duration}</span>
        </div>
        <div className="flex flex-col items-center justify-center rounded-2xl border border-gray-800 bg-gray-900/60 p-3 text-center">
          <span className="text-[11px] font-medium text-gray-400">{t.sessionDetail.totalSets}</span>
          <span className="mt-1 text-base font-bold text-white">{totalSets}</span>
        </div>
        <div className="flex flex-col items-center justify-center rounded-2xl border border-gray-800 bg-gray-900/60 p-3 text-center">
          <span className="text-[11px] font-medium text-gray-400">{t.sessionDetail.volume}</span>
          <span className="mt-1 text-base font-bold text-white">{formatNumber(totalVolumeKg, language)} kg</span>
        </div>
      </div>

      <FeelingCard session={session} />

      {/* Exercises Breakdown */}
      <div className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400">
          {t.sessionDetail.exercises(session.exercises.length)}
        </h2>

        {session.exercises.length === 0 ? (
          <div className="rounded-2xl border border-gray-800 bg-gray-900/40 p-6 text-center text-sm text-gray-500">
            {t.sessionDetail.noExercises}
          </div>
        ) : (
          supersetSegments(session.exercises).map((segment) =>
            segment.kind === 'single' ? (
              <Fragment key={session.exercises[segment.index]!.id || segment.index}>
                {renderExercise(session.exercises[segment.index]!, segment.index)}
              </Fragment>
            ) : (
              <SupersetGroup key={session.exercises[segment.indices[0]!]!.id || segment.indices[0]} letter={segment.letter}>
                <div className="space-y-2">
                  {segment.indices.map((index, position) =>
                    <Fragment key={session.exercises[index]!.id || index}>
                      {renderExercise(session.exercises[index]!, index, `${segment.letter}${position + 1}`)}
                    </Fragment>
                  )}
                </div>
              </SupersetGroup>
            )
          )
        )}
      </div>
    </>
  )
}
