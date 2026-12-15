import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useWorkoutHistoryStore } from '../stores/workoutHistoryStore'
import { useOfflineQueueStore } from '../stores/offlineQueueStore'
import { deleteWorkout } from '../stores/deleteWorkout'
import { usePlanStore } from '../stores/planStore'
import { SaveAsRoutineModal } from '../components/SaveAsRoutineModal'
import { SessionDetailView } from '../components/SessionDetailView'
import { ReviewBadge, TrainerFeedbackCard } from '../components/SessionReview'
import { SessionEditForm } from '../components/SessionEditForm'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'
import { useErrorText, useT } from '../i18n/useT'

export function SessionDetailPage() {
  const t = useT()
  const errorOf = useErrorText()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { selectedSession, loading, error, fetchSessionById, clearSelectedSession } =
    useWorkoutHistoryStore()
  const pendingSession = useOfflineQueueStore((s) =>
    id ? s.pendingSessions.find((p) => p.id === id) ?? null : null
  )

  const displaySession = pendingSession ?? selectedSession
  const [saveOpen, setSaveOpen] = useState(false)
  const [savedName, setSavedName] = useState<string | null>(null)
  // Editing a finished workout (P24.5)
  const editSession = useWorkoutHistoryStore((s) => s.editSession)
  const [editing, setEditing] = useState(false)
  const [editSaving, setEditSaving] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)
  // Deleting a workout (P29.4)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  // Plans for the "Save as routine" folder picker (cached; never blocks the page)
  useEffect(() => {
    void usePlanStore.getState().fetchPlans()
  }, [])

  useEffect(() => {
    if (id && !pendingSession) {
      fetchSessionById(id)
    }
    return () => {
      clearSelectedSession()
    }
  }, [id, pendingSession, fetchSessionById, clearSelectedSession])

  const handleBack = () => {
    navigate('/history')
  }

  const startEditing = () => {
    setEditError(null)
    setEditing(true)
  }

  const handleSaveEdit = async (edited: WorkoutSession) => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setEditError(t.sessionDetail.offlineEdit)
      return
    }
    setEditSaving(true)
    setEditError(null)
    try {
      await editSession(edited)
      setEditing(false)
    } catch (err) {
      setEditError(errorOf(err))
    } finally {
      setEditSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!id) return
    setDeleting(true)
    setDeleteError(null)
    try {
      await deleteWorkout(id)
      navigate('/history', { replace: true })
    } catch (err) {
      setDeleteError(errorOf(err))
      setDeleting(false)
    }
  }

  // Loading skeleton
  if (loading && !displaySession) {
    return (
      <div className="space-y-6 pb-12 animate-pulse">
        <div className="h-6 w-32 bg-gray-800 rounded-lg" />
        <div className="space-y-2">
          <div className="h-8 w-64 bg-gray-800 rounded-lg" />
          <div className="h-4 w-40 bg-gray-800 rounded-lg" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="h-20 bg-gray-900 rounded-2xl border border-gray-800" />
          <div className="h-20 bg-gray-900 rounded-2xl border border-gray-800" />
          <div className="h-20 bg-gray-900 rounded-2xl border border-gray-800" />
        </div>
        <div className="space-y-4">
          <div className="h-36 bg-gray-900 rounded-2xl border border-gray-800" />
          <div className="h-36 bg-gray-900 rounded-2xl border border-gray-800" />
        </div>
      </div>
    )
  }

  // Not found or error
  if (!displaySession) {
    return (
      <div className="space-y-6 pb-12 text-center py-12">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10 text-red-400 border border-red-500/20">
          <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h2 className="text-lg font-bold text-white">{t.sessionDetail.notFoundTitle}</h2>
        <p className="text-sm text-gray-400 max-w-sm mx-auto">
          {error ? errorOf(error) : t.sessionDetail.notFoundBody}
        </p>
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex items-center gap-2 rounded-xl bg-gray-800 px-4 py-2 text-sm font-semibold text-white hover:bg-gray-700 transition"
        >
          {t.sessionDetail.backToHistoryArrow}
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-16">
      {/* Back button */}
      <div>
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-400 hover:text-white transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          {t.sessionDetail.backToHistory}
        </button>
      </div>

      {editing && !pendingSession ? (
        <SessionEditForm
          session={displaySession}
          isSaving={editSaving}
          error={editError}
          onSave={handleSaveEdit}
          onCancel={() => setEditing(false)}
        />
      ) : (
      <SessionDetailView
        session={displaySession}
        badge={
          pendingSession ? (
            <span className="inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
              {t.history.pendingSync}
            </span>
          ) : (
            <ReviewBadge session={displaySession} />
          )
        }
        actions={
          <>
          <TrainerFeedbackCard session={displaySession} />
          {/* Fix mistakes after finishing (P24.5); a workout still waiting to sync can't be edited yet */}
          {!pendingSession && displaySession.finishedAt && displaySession.exercises.length > 0 && (
            <button
              type="button"
              onClick={startEditing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gray-800 px-3 py-1.5 text-xs font-medium text-gray-200 hover:bg-gray-700 hover:text-white transition"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536M9 13l6.232-6.232a2.5 2.5 0 113.536 3.536L12.536 16.536 9 17l.464-3.536z" />
              </svg>
              {t.sessionDetail.editWorkout}
            </button>
          )}
          {/* Copy a past workout into the athlete's own routines (allowed even from a coach's routine) */}
          {displaySession.exercises.length > 0 && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-gray-800 bg-gray-900/60 p-3">
              <p className="text-xs text-gray-400">
                {savedName ? t.sessionDetail.savedToRoutines(savedName) : t.sessionDetail.keepAsRoutine}
              </p>
              <button
                type="button"
                onClick={() => setSaveOpen(true)}
                className="shrink-0 rounded-lg bg-gray-800 px-3 py-1.5 text-xs font-medium text-blue-400 hover:bg-gray-700 hover:text-white transition"
              >
                {t.sessionDetail.saveAsRoutine}
              </button>
            </div>
          )}
          {/* Delete (P29.4): a queued workout is only taken out of the queue */}
          <button
            type="button"
            onClick={() => {
              setDeleteError(null)
              setConfirmingDelete(true)
            }}
            className="inline-flex items-center gap-1.5 self-start rounded-lg px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-950/30 hover:text-red-300 transition"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            {t.sessionDetail.deleteWorkout}
          </button>
          </>
        }
      />
      )}

      {confirmingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-workout-title"
            className="w-full max-w-sm rounded-2xl border border-gray-800 bg-gray-900 p-5 shadow-xl space-y-3"
          >
            <h3 id="delete-workout-title" className="text-base font-semibold text-white">
              {t.sessionDetail.deleteTitle}
            </h3>
            <p className="text-xs text-gray-300">{pendingSession ? t.sessionDetail.deleteBodyPending : t.sessionDetail.deleteBody}</p>
            {!pendingSession && (displaySession.trainerFeedback || displaySession.reviewedAt) && (
              <p className="text-xs text-amber-200">{t.sessionDetail.deleteFeedback}</p>
            )}
            {deleteError && (
              <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                {deleteError}
              </p>
            )}
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmingDelete(false)}
                className="flex-1 rounded-xl bg-gray-800 py-2.5 text-xs font-medium text-gray-300 hover:bg-gray-700 hover:text-white disabled:opacity-50 transition"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDelete()}
                className="flex-1 rounded-xl bg-red-600 py-2.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50 transition"
              >
                {deleting ? t.sessionDetail.deleting : t.sessionDetail.deleteWorkout}
              </button>
            </div>
          </div>
        </div>
      )}

      <SaveAsRoutineModal
        isOpen={saveOpen}
        session={displaySession}
        context="history"
        onClose={() => setSaveOpen(false)}
        onSaved={(name) => {
          setSavedName(name)
          setSaveOpen(false)
        }}
      />
    </div>
  )
}
