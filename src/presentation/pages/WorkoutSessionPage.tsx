import { useState, useEffect, useMemo, Fragment } from 'react'
import { useNavigate } from 'react-router-dom'
import { useWorkoutSessionStore } from '../stores/workoutSessionStore'
import { useWorkoutHistoryStore } from '../stores/workoutHistoryStore'
import { useOfflineQueueStore } from '../stores/offlineQueueStore'
import { SessionExerciseActions } from '../components/SessionExerciseActions'
import { SessionExerciseCard } from '../components/SessionExerciseCard'
import { SaveAsRoutineModal } from '../components/SaveAsRoutineModal'
import { TextSizeControl } from '../components/TextSizeControl'
import { useDisplayPrefsStore } from '../stores/displayPrefsStore'
import { textScaleStyle } from '../utils/textSize'
import { getPreviousExerciseSets } from '../utils/previousPerformance'
import { previousExerciseNote } from '@/domain/entities/PreviousPerformance'
import { mergeSessionsWithQueue } from '../utils/sessionMerge'
import { useInstallPromptStore } from '../stores/installPromptStore'
import { CoachingNote } from '../components/CoachingNote'
import { SupersetGroup, SupersetLinkButton } from '../components/Superset'
import { supersetTone } from '../utils/supersetTone'
import { ExerciseReorderList, ReorderHint } from '../components/ExerciseReorderList'
import { useLongPress } from '../hooks/useLongPress'
import { isLinkedToNext, nextSupersetSet, supersetSegments } from '@/domain/entities/Superset'
import type { SessionFeeling, WorkoutSession } from '@/domain/entities/WorkoutSession'
import { FeelingPickerModal } from '../components/SessionFeeling'
import { useErrorText, useExerciseName, useT } from '../i18n/useT'

export function formatTimer(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  const mm = String(minutes).padStart(2, '0')
  const ss = String(seconds).padStart(2, '0')

  if (hours > 0) {
    const hh = String(hours).padStart(2, '0')
    return `${hh}:${mm}:${ss}`
  }
  return `${mm}:${ss}`
}

export function WorkoutSessionPage() {
  const t = useT()
  const errorOf = useErrorText()
  const nameOf = useExerciseName()
  const navigate = useNavigate()
  const activeSession = useWorkoutSessionStore((s) => s.activeSession)
  const hasHydrated = useWorkoutSessionStore((s) => s._hasHydrated)
  const discard = useWorkoutSessionStore((s) => s.discard)
  const updateSet = useWorkoutSessionStore((s) => s.updateSet)
  const toggleSetLogged = useWorkoutSessionStore((s) => s.toggleSetLogged)
  const addSet = useWorkoutSessionStore((s) => s.addSet)
  const removeLastSet = useWorkoutSessionStore((s) => s.removeLastSet)
  const toggleSupersetWithNext = useWorkoutSessionStore((s) => s.toggleSupersetWithNext)
  const moveExercise = useWorkoutSessionStore((s) => s.moveExercise)
  const updateExerciseNotes = useWorkoutSessionStore((s) => s.updateExerciseNotes)
  const setExerciseTimed = useWorkoutSessionStore((s) => s.setExerciseTimed)
  const removeExercise = useWorkoutSessionStore((s) => s.removeExercise)
  // The exercise whose replace / remove sheet is open (P29.1)
  const [actionsFor, setActionsFor] = useState<string | null>(null)
  const [reordering, setReordering] = useState(false)
  const longPress = useLongPress(() => setReordering(true))
  const finishSession = useWorkoutSessionStore((s) => s.finishSession)
  const setFeeling = useWorkoutSessionStore((s) => s.setFeeling)
  const isSaving = useWorkoutSessionStore((s) => s.isSaving)
  const sessionError = useWorkoutSessionStore((s) => s.error)
  const workoutTextSize = useDisplayPrefsStore((s) => s.workoutTextSize)

  const historySessions = useWorkoutHistoryStore((s) => s.sessions)
  const pendingSessions = useOfflineQueueStore((s) => s.pendingSessions)
  const fetchHistorySessions = useWorkoutHistoryStore((s) => s.fetchSessions)

  const allHistorySessions = useMemo(
    () => mergeSessionsWithQueue(historySessions, pendingSessions),
    [historySessions, pendingSessions]
  )

  useEffect(() => {
    fetchHistorySessions()
  }, [fetchHistorySessions])

  // Suggested sets take last time's numbers as soon as history is at hand, including a late fetch,
  // a resumed workout and an exercise added mid-workout. Typed or confirmed sets are never touched (P27.4).
  const applyPrefill = useWorkoutSessionStore((s) => s.applyPrefill)
  // Keyed by the exercises themselves, so a replaced exercise (same count) is filled too (P29.1)
  const exerciseKey = activeSession?.exercises.map((e) => e.exerciseId).join('|') ?? ''
  useEffect(() => {
    if (exerciseKey) applyPrefill(allHistorySessions)
  }, [allHistorySessions, exerciseKey, applyPrefill])

  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false)
  const [showIncompleteWarning, setShowIncompleteWarning] = useState(false)
  const [showFeelingPicker, setShowFeelingPicker] = useState(false)
  const [completedSessionToSave, setCompletedSessionToSave] = useState<WorkoutSession | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)

  const [elapsedSeconds, setElapsedSeconds] = useState(() => {
    if (!activeSession?.startedAt) return 0
    const start = new Date(activeSession.startedAt).getTime()
    return Math.max(0, Math.floor((Date.now() - start) / 1000))
  })

  // Redirect to /routines if no active session (only after storage rehydration finishes)
  useEffect(() => {
    if (!hasHydrated) return
    if (!activeSession && !completedSessionToSave) {
      navigate('/routines', { replace: true })
    }
  }, [hasHydrated, activeSession, completedSessionToSave, navigate])

  // Live timer tick from startedAt
  useEffect(() => {
    if (!activeSession?.startedAt) return

    const updateTimer = () => {
      const start = new Date(activeSession.startedAt).getTime()
      const now = Date.now()
      setElapsedSeconds(Math.max(0, Math.floor((now - start) / 1000)))
    }

    updateTimer()
    const interval = setInterval(updateTimer, 1000)
    return () => clearInterval(interval)
  }, [activeSession?.startedAt])

  const currentSession = activeSession || completedSessionToSave

  const previousSetsByExercise = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getPreviousExerciseSets>>()
    if (!currentSession) return map
    for (const ex of currentSession.exercises) {
      map.set(ex.exerciseId, getPreviousExerciseSets(allHistorySessions, ex.exerciseId, currentSession.id))
    }
    return map
  }, [currentSession, allHistorySessions])

  const previousNoteByExercise = useMemo(() => {
    const map = new Map<string, ReturnType<typeof previousExerciseNote>>()
    if (!currentSession) return map
    for (const ex of currentSession.exercises) {
      map.set(ex.exerciseId, previousExerciseNote(allHistorySessions, ex.exerciseId, currentSession.id))
    }
    return map
  }, [currentSession, allHistorySessions])

  if (!currentSession) {
    return null
  }

  const handleConfirmDiscard = () => {
    discard()
    setShowDiscardConfirm(false)
    navigate('/routines', { replace: true })
  }

  const incompleteSetsCount = currentSession.exercises.reduce(
    (acc, ex) => acc + ex.sets.filter((s) => !s.isCompleted).length,
    0
  )

  const handleFinishClick = () => {
    if (incompleteSetsCount > 0) {
      setShowIncompleteWarning(true)
    } else {
      setShowFeelingPicker(true)
    }
  }

  const handleFinishAnyway = () => {
    setShowIncompleteWarning(false)
    setShowFeelingPicker(true)
  }

  // "How did you feel?" (P24.4): saved with the workout, or skipped
  const handleFeelingFinish = (feeling: SessionFeeling | null, note: string) => {
    setFeeling(feeling, note)
    executeFinish()
  }

  const executeFinish = async () => {
    setShowIncompleteWarning(false)
    setLocalError(null)
    try {
      const saved = await finishSession()
      // A finished workout is the moment to offer installing (P22.1)
      useInstallPromptStore.getState().markWorkoutFinished()
      if (!saved.routineId && saved.exercises.length > 0) {
        setCompletedSessionToSave(saved)
      } else {
        navigate('/history')
      }
    } catch (err) {
      setLocalError(errorOf(err))
    } finally {
      setShowFeelingPicker(false)
    }
  }

  const displayedError = localError || sessionError
  const exercises = currentSession.exercises
  const actionsExercise = actionsFor ? exercises.find((e) => e.exerciseId === actionsFor) : undefined

  const exerciseCard = (index: number, supersetLabel?: string) => {
    const ex = exercises[index]!
    return (
      <div {...(exercises.length > 1 ? longPress : {})} className="select-none [-webkit-touch-callout:none] [&_input]:select-text [&_textarea]:select-text">
      <SessionExerciseCard
        exercise={ex}
        supersetLabel={supersetLabel}
        previousSets={previousSetsByExercise.get(ex.exerciseId)}
        previousNote={previousNoteByExercise.get(ex.exerciseId)}
        onUpdateSet={(setNumber, data) => updateSet(ex.exerciseId, setNumber, data)}
        onToggleSetLogged={(setNumber) => toggleSetLogged(ex.exerciseId, setNumber)}
        onAddSet={() => addSet(ex.exerciseId)}
        onRemoveLastSet={() => removeLastSet(ex.exerciseId)}
        onUpdateNotes={(notes) => updateExerciseNotes(ex.exerciseId, notes)}
        onSetTimed={(timed) => setExerciseTimed(ex.exerciseId, timed)}
        onOpenActions={() => setActionsFor(ex.exerciseId)}
      />
      </div>
    )
  }

  const linkButton = (index: number, letter?: string) =>
    index < exercises.length - 1 ? (
      <SupersetLinkButton
        linked={isLinkedToNext(exercises, index)}
        letter={letter}
        upperName={nameOf(exercises[index]!)}
        lowerName={nameOf(exercises[index + 1]!)}
        onToggle={() => toggleSupersetWithNext(index)}
      />
    ) : null

  return (
    <div
      data-testid="workout-screen"
      data-text-size={workoutTextSize}
      style={textScaleStyle(workoutTextSize)}
      className="flex min-h-screen flex-col bg-gray-950 text-white pb-24"
    >
      {/* Sticky Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-gray-800 bg-gray-950/95 px-4 py-3 backdrop-blur">
        <div className="min-w-0 flex-1 pr-3">
          <h1 className="truncate text-base font-bold text-white">{currentSession.title}</h1>
          <div className="flex items-center gap-1.5 mt-0.5">
            <svg
              className="h-3.5 w-3.5 text-blue-400 animate-pulse"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span
              data-testid="session-timer"
              className="font-mono text-xs font-semibold text-blue-400 tracking-wider"
            >
              {formatTimer(elapsedSeconds)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <TextSizeControl />
          <button
            type="button"
            disabled={isSaving}
            onClick={() => setShowDiscardConfirm(true)}
            className="rounded-lg border border-red-900/40 bg-red-950/20 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-900/40 hover:text-red-300 disabled:opacity-50 transition"
          >
            {t.workout.discard}
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleFinishClick}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm shadow-emerald-600/20 active:scale-95 disabled:opacity-50 transition"
          >
            {isSaving ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>{t.workout.saving}</span>
              </>
            ) : (
              t.workout.finish
            )}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-md w-full mx-auto px-4 py-4 space-y-4">
        {displayedError && (
          <div className="rounded-xl border border-red-900/50 bg-red-950/40 p-3 text-xs text-red-300 flex items-center justify-between">
            <span>{displayedError}</span>
            <button
              type="button"
              onClick={() => setLocalError(null)}
              className="text-xs text-red-400 hover:text-white underline ml-2 shrink-0"
            >
              {t.workout.dismiss}
            </button>
          </div>
        )}

        {currentSession.routineNotes && <CoachingNote notes={currentSession.routineNotes} label={t.workout.routineNotes} />}

        {currentSession.exercises.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-800 p-8 text-center space-y-3 mt-6">
            <p className="text-sm text-gray-400">{t.workout.noExercises}</p>
            <button
              type="button"
              onClick={() => navigate('/exercises/pick?mode=session')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition"
            >
              {t.workout.addExercise}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Hold an exercise (or "Reorder") to reorder (P24.2c) */}
            {reordering && exercises.length > 1 ? (
              <ExerciseReorderList
                items={exercises.map((e, i) => ({ id: e.id ?? `idx-${i}`, name: nameOf(e), supersetGroup: e.supersetGroup }))}
                onMove={moveExercise}
                onDone={() => setReordering(false)}
              />
            ) : (
            <>
            {exercises.length > 1 && <ReorderHint onReorder={() => setReordering(true)} />}
            {/* Standalone exercises and bracketed supersets, with a link toggle between neighbours (P24.2b) */}
            <div className="space-y-1.5">
              {supersetSegments(exercises).map((segment) => {
                if (segment.kind === 'single') {
                  return (
                    <Fragment key={exercises[segment.index]!.id ?? segment.index}>
                      {exerciseCard(segment.index)}
                      {linkButton(segment.index)}
                    </Fragment>
                  )
                }
                const members = segment.indices.map((i) => exercises[i]!)
                const next = nextSupersetSet(members)
                return (
                  <Fragment key={members[0]!.id ?? segment.indices[0]}>
                    <SupersetGroup
                      letter={segment.letter}
                      hint={
                        next && (
                          <p data-testid="superset-up-next" className={`mb-2 px-1 ts-xs font-semibold ${supersetTone(segment.letter).hint}`}>
                            {t.workout.upNext(nameOf(members[next.position]!), next.setNumber)}
                          </p>
                        )
                      }
                    >
                      {segment.indices.map((index, position) => (
                        <Fragment key={exercises[index]!.id ?? index}>
                          {exerciseCard(index, `${segment.letter}${position + 1}`)}
                          {position < segment.indices.length - 1 && linkButton(index, segment.letter)}
                        </Fragment>
                      ))}
                    </SupersetGroup>
                    {linkButton(segment.indices.at(-1)!)}
                  </Fragment>
                )
              })}
            </div>
            </>
            )}

            <button
              type="button"
              onClick={() => navigate('/exercises/pick?mode=session')}
              className="w-full py-3 border-2 border-dashed border-gray-800 hover:border-gray-700 rounded-xl text-gray-400 font-medium flex items-center justify-center gap-2 text-xs transition"
            >
              {t.workout.addExercise}
            </button>

            {/* Bottom Finish Workout Button */}
            <div className="pt-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={handleFinishClick}
                className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm text-center shadow-lg shadow-emerald-600/20 transition active:scale-[0.99] disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isSaving ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>{t.workout.savingWorkout}</span>
                  </>
                ) : (
                  t.workout.finishWorkout
                )}
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Incomplete Sets Warning Modal */}
      {showIncompleteWarning && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-gray-800 bg-gray-900 p-5 shadow-xl space-y-3">
            <h3 className="text-base font-semibold text-white">{t.workout.incompleteTitle}</h3>
            <p className="text-xs text-gray-300">
              {t.workout.incompleteBody(incompleteSetsCount)}
            </p>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowIncompleteWarning(false)}
                className="flex-1 rounded-xl bg-gray-800 py-2.5 text-xs font-medium text-gray-300 hover:bg-gray-700 hover:text-white transition"
              >
                {t.workout.backToWorkout}
              </button>
              <button
                type="button"
                onClick={handleFinishAnyway}
                className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 transition"
              >
                {t.workout.finishAnyway}
              </button>
            </div>
          </div>
        </div>
      )}

      <FeelingPickerModal
        isOpen={showFeelingPicker}
        isSaving={isSaving}
        initialFeeling={currentSession.feeling ?? null}
        initialNote={currentSession.feelingNote ?? null}
        onFinish={handleFeelingFinish}
        onBack={() => setShowFeelingPicker(false)}
      />

      {/* Replace / remove an exercise (P29.1) */}
      {actionsExercise && (
        <SessionExerciseActions
          exercise={actionsExercise}
          name={nameOf(actionsExercise)}
          onClose={() => setActionsFor(null)}
          onRemove={() => {
            removeExercise(actionsExercise.exerciseId)
            setActionsFor(null)
          }}
          onReplace={() => {
            setActionsFor(null)
            navigate(`/exercises/pick?mode=session&replace=${encodeURIComponent(actionsExercise.exerciseId)}`)
          }}
        />
      )}

      {/* Discard Confirmation Modal */}
      {showDiscardConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-gray-800 bg-gray-900 p-5 shadow-xl space-y-3">
            <h3 className="text-base font-semibold text-white">{t.workout.discardTitle}</h3>
            <p className="text-xs text-gray-300">
              {t.workout.discardBody}
            </p>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDiscardConfirm(false)}
                className="flex-1 rounded-xl bg-gray-800 py-2.5 text-xs font-medium text-gray-300 hover:bg-gray-700 hover:text-white transition"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={handleConfirmDiscard}
                className="flex-1 rounded-xl bg-red-600 py-2.5 text-xs font-semibold text-white hover:bg-red-500 transition"
              >
                {t.workout.discardWorkout}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Save Completed Workout as Routine Modal */}
      <SaveAsRoutineModal
        isOpen={completedSessionToSave !== null}
        session={completedSessionToSave}
        onClose={() => navigate('/history')}
        onSaved={() => navigate('/history')}
      />
    </div>
  )
}
