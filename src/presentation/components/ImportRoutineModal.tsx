import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { Exercise } from '@/domain/entities/Exercise'
import type { CreateRoutineInput } from '@/domain/repositories/IRoutineRepository'
import { ParseWorkoutImportJson } from '@/domain/usecases/ParseWorkoutImportJson'
import type { CreateExerciseInput } from '@/domain/usecases/CreateExercise'
import {
  CompleteRoutineImport,
  importBlockerIssues,
  importReviewItems,
  initialDecisions,
  needsReview,
  type ExerciseDecision,
  type ImportDecisions,
} from '@/domain/usecases/CompleteRoutineImport'
import {
  AI_IMPORT_SKILL_FILENAME,
  buildAiImportPrompt,
  buildAiImportSkill,
  PLAN_TEXT_MAX,
} from '@/domain/usecases/BuildAiImportPrompt'
import { supersetLabels } from '@/domain/entities/Superset'
import { formatTarget } from '@/presentation/utils/formatReps'
import { SupersetBadge } from './Superset'
import { ImportExerciseReview } from './ImportExerciseReview'
import { useLanguage, useT } from '../i18n/useT'
import { errorText, issueText } from '../i18n/errors'
import type { Dictionary } from '../i18n/dictionaries'

interface ImportRoutineModalProps {
  isOpen: boolean
  exercises: Exercise[]
  exercisesLoading?: boolean
  onClose: () => void
  onSaveRoutines: (inputs: CreateRoutineInput[]) => Promise<void>
  onSaveAndStartRoutine?: (input: CreateRoutineInput) => Promise<void>
  /** Creates an exercise the import doesn't find (P27.2); without it, unknown ones can only be mapped or skipped */
  onCreateExercise?: (input: CreateExerciseInput) => Promise<Exercise>
  /** Where the routines go, e.g. "Saved to Maria's account" (trainer screens) */
  destination?: string
}

const parser = new ParseWorkoutImportJson()

/** A sample of the JSON format: the same in every language */
const JSON_PLACEHOLDER = '{"name":"Push Day","exercises":[{"exerciseId":"...","sets":3,"repsMin":8,"repsMax":12}]}' // i18n-ignore


type PromptStatus = 'copied' | 'copied-with-plan' | 'copy-failed' | 'downloaded' | null

function saveErrorMessage(err: unknown, t: Dictionary): string {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return t.importModal.offline
  return errorText(err, t)
}

/** How a reviewed exercise shows in the preview */
function reviewedLabel(decision: ExerciseDecision | null | undefined, t: Dictionary): { text: string; className: string } {
  const text = t.importModal.reviewed
  if (decision?.action === 'create') return { text: text.create, className: 'bg-purple-950 text-purple-300 border-purple-800/60' }
  if (decision?.action === 'skip') return { text: text.skip, className: 'bg-raised text-muted border-line-strong' }
  if (decision?.action === 'map') return { text: text.map, className: 'bg-blue-950 text-blue-300 border-blue-800/60' }
  return { text: text.open, className: 'bg-warning-deep text-warning border-amber-800/60' }
}

function downloadTextFile(fileName: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function ImportRoutineModal({
  isOpen,
  exercises,
  exercisesLoading = false,
  onClose,
  onSaveRoutines,
  onSaveAndStartRoutine,
  onCreateExercise,
  destination,
}: ImportRoutineModalProps) {
  const t = useT()
  const language = useLanguage()
  const [rawJson, setRawJson] = useState('')
  /** The plan's text, pasted to go inside the prompt (P41.1); never saved */
  const [planText, setPlanText] = useState('')
  const [fileName, setFileName] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [promptStatus, setPromptStatus] = useState<PromptStatus>(null)
  /** The user's review choices; anything not chosen yet uses its default */
  const [chosen, setChosen] = useState<ImportDecisions>({})
  const fileInputRef = useRef<HTMLInputElement>(null)
  const titleId = useId()
  const textareaId = useId()
  const planId = useId()
  const planHintId = useId()

  useEffect(() => {
    if (isOpen) {
      setRawJson('')
      setPlanText('')
      setFileName(null)
      setIsSubmitting(false)
      setSubmitError(null)
      setPromptStatus(null)
      setChosen({})
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isSubmitting, onClose])

  const parseResult = useMemo(() => {
    if (!rawJson.trim()) {
      return { routines: [], errors: [], warnings: [], issues: [], warningIssues: [] }
    }
    return parser.execute(rawJson, exercises)
  }, [rawJson, exercises])

  const canCreate = onCreateExercise !== undefined
  const reviewItems = useMemo(() => importReviewItems(parseResult.routines), [parseResult.routines])
  const decisions = useMemo(
    () => ({ ...initialDecisions(reviewItems, canCreate), ...chosen }),
    [reviewItems, canCreate, chosen],
  )
  const blockers = useMemo(() => importBlockerIssues(parseResult.routines, decisions), [parseResult.routines, decisions])

  if (!isOpen) return null

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    setSubmitError(null)
    try {
      const text = await file.text()
      setRawJson(text)
    } catch {
      setSubmitError(t.importModal.readFailed)
    }
    e.target.value = ''
  }

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(buildAiImportPrompt(exercises, planText))
      setPromptStatus(planText.trim() ? 'copied-with-plan' : 'copied')
    } catch {
      setPromptStatus('copy-failed')
    }
  }

  const handleDownloadSkill = () => {
    downloadTextFile(AI_IMPORT_SKILL_FILENAME, buildAiImportSkill(exercises, new Date(), t.importModal.skillHeader))
    setPromptStatus('downloaded')
  }

  const canImport =
    !exercisesLoading &&
    !isSubmitting &&
    parseResult.routines.length > 0 &&
    parseResult.errors.length === 0 &&
    blockers.length === 0

  /** Creates the exercises the user chose to create, then returns the routines to save */
  const completeImport = (routines: typeof parseResult.routines) =>
    new CompleteRoutineImport(async (input) => {
      // Unreachable from the UI: "Create" isn't offered without onCreateExercise
      if (!onCreateExercise) throw new Error('Creating exercises is not available here') // i18n-ignore
      return onCreateExercise(input)
    }).execute(routines, decisions, exercises)

  const handleSave = async () => {
    if (!canImport) return
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      await onSaveRoutines(await completeImport(parseResult.routines))
      onClose()
    } catch (err) {
      setSubmitError(saveErrorMessage(err, t))
      setIsSubmitting(false)
    }
  }

  const handleSaveAndStart = async () => {
    if (!canImport || !onSaveAndStartRoutine || parseResult.routines.length !== 1) return
    const first = parseResult.routines[0]
    if (!first) return
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      const [input] = await completeImport([first])
      await onSaveAndStartRoutine(input!)
      onClose()
    } catch (err) {
      setSubmitError(saveErrorMessage(err, t))
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className="fixed inset-0"
        aria-hidden="true"
        onClick={() => {
          if (!isSubmitting) onClose()
        }}
      />

      <div className="relative z-10 w-full max-w-lg max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-line bg-surface shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-line p-5 pb-3">
          <div>
            <h3 id={titleId} className="text-base font-semibold text-fg">
              {t.importModal.title}
            </h3>
            <p className="text-xs text-muted">
              {t.importModal.subtitle}
            </p>
            {destination && <p className="mt-0.5 text-xs font-medium text-blue-300">{destination}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label={t.importModal.close}
            className="rounded-lg p-1 text-muted hover:bg-raised hover:text-fg transition"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {exercisesLoading && (
            <div className="rounded-xl border border-blue-900/50 bg-blue-950/30 p-3 text-xs text-blue-300">
              {t.importModal.loadingCatalog}
            </div>
          )}

          {/* Prompt kit (P27.1) */}
          <div className="rounded-xl border border-line bg-canvas/50 p-3 space-y-2">
            <p className="text-xs text-tertiary">
              {t.importModal.promptIntro}
            </p>
            {/* The plan goes inside the prompt (P41.1) */}
            <label htmlFor={planId} className="block text-xs font-medium text-tertiary">
              {t.importModal.planLabel}
            </label>
            <textarea
              id={planId}
              rows={4}
              maxLength={PLAN_TEXT_MAX}
              value={planText}
              onChange={(e) => {
                setPlanText(e.target.value)
                setPromptStatus(null)
              }}
              placeholder={t.importModal.planPlaceholder}
              aria-describedby={planHintId}
              className="w-full rounded-xl border border-line bg-canvas p-3 text-xs text-fg-soft placeholder-faint focus:border-blue-500 focus:outline-none"
            />
            <p id={planHintId} className="text-[11px] text-subtle">{t.importModal.planHint}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCopyPrompt}
                disabled={exercisesLoading}
                className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                {t.importModal.copyPrompt}
              </button>
              <button
                type="button"
                onClick={handleDownloadSkill}
                disabled={exercisesLoading}
                className="rounded-lg border border-line-strong bg-raised px-3 py-1.5 text-xs font-medium text-secondary hover:bg-strong disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                {t.importModal.downloadSkill}
              </button>
            </div>
            {promptStatus && (
              <p role="status" className={`text-[11px] ${promptStatus === 'copy-failed' ? 'text-red-300' : 'text-emerald-300'}`}>
                {promptStatus === 'copied' && t.importModal.copied}
                {promptStatus === 'copied-with-plan' && t.importModal.copiedWithPlan}
                {promptStatus === 'copy-failed' && t.importModal.copyFailed}
                {promptStatus === 'downloaded' && t.importModal.downloaded}
              </p>
            )}
            <p className="text-[11px] text-subtle">{t.importModal.listNote(exercises.length)}</p>
          </div>

          {/* Upload + Paste */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor={textareaId} className="text-xs font-medium text-tertiary">
                {t.importModal.routineJson}
              </label>
              <div className="flex items-center gap-2">
                {fileName && (
                  <span className="text-[11px] text-muted truncate max-w-[140px]">
                    {fileName}
                  </span>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  className="hidden"
                  aria-label={t.importModal.uploadLabel}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-line-strong bg-raised px-2.5 py-1 text-xs font-medium text-secondary hover:bg-strong transition"
                >
                  {t.importModal.upload}
                </button>
              </div>
            </div>

            <textarea
              id={textareaId}
              rows={6}
              value={rawJson}
              onChange={(e) => {
                setRawJson(e.target.value)
                setSubmitError(null)
              }}
              placeholder={JSON_PLACEHOLDER}
              className="w-full rounded-xl border border-line bg-canvas p-3 font-mono text-xs text-fg-soft placeholder-faint focus:border-blue-500 focus:outline-none"
            />
            <p className="text-[11px] text-subtle">{t.importModal.supersetsHint}</p>
          </div>

          {/* Submit Error */}
          {submitError && (
            <div className="rounded-xl border border-red-900/50 bg-red-950/40 p-3 text-xs text-red-300">
              {submitError}
            </div>
          )}

          {/* Validation Errors */}
          {parseResult.errors.length > 0 && (
            <div className="rounded-xl border border-red-900/50 bg-red-950/40 p-3 space-y-1.5">
              <p className="text-xs font-semibold text-red-300">
                {t.importModal.validationErrors(parseResult.errors.length)}
              </p>
              <ul className="list-disc pl-4 space-y-1 text-xs text-red-200/90">
                {(parseResult.issues ?? []).map((issue, idx) => (
                  <li key={idx}>{issueText(issue, t)}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Fuzzy Match Warnings */}
          {parseResult.warnings.length > 0 && (
            <div className="rounded-xl border border-amber-900/50 bg-warning-deep/30 p-3 space-y-1.5">
              <p className="text-xs font-semibold text-warning">
                {t.importModal.matchedByName(parseResult.warnings.length)}
              </p>
              <ul className="list-disc pl-4 space-y-1 text-xs text-warning-soft/90">
                {(parseResult.warningIssues ?? []).map((issue, idx) => (
                  <li key={idx}>{issueText(issue, t)}</li>
                ))}
              </ul>
            </div>
          )}

          <ImportExerciseReview
            items={reviewItems}
            decisions={decisions}
            onChange={(key, decision) => setChosen((prev) => ({ ...prev, [key]: decision }))}
            exercises={exercises}
            canCreate={canCreate}
          />

          {parseResult.routines.length > 0 && blockers.length > 0 && (
            <ul role="note" className="space-y-0.5 text-[11px] text-warning">
              {blockers.map((b) => (
                <li key={b.message}>{issueText(b, t)}</li>
              ))}
            </ul>
          )}

          {/* Preview */}
          {parseResult.routines.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                {t.importModal.preview(parseResult.routines.length)}
              </p>
              {parseResult.routines.map((routine, rIdx) => (
                <div
                  key={rIdx}
                  className="rounded-xl border border-line bg-canvas/70 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-fg">{routine.name}</h4>
                    <span className="text-[11px] text-muted">
                      {t.units.exercises(routine.exercises.length)}
                    </span>
                  </div>
                  {routine.notes && (
                    <p className="whitespace-pre-line text-[11px] text-muted">{routine.notes}</p>
                  )}
                  <ul className="divide-y divide-line/80">
                    {routine.exercises.map((ex, eIdx) => {
                      const label = supersetLabels(routine.exercises)[eIdx]
                      const decision = needsReview(ex) ? decisions[ex.reviewKey] : undefined
                      const reviewed = needsReview(ex) ? reviewedLabel(decision, t) : null
                      const skipped = decision?.action === 'skip'
                      const shownName =
                        decision?.action === 'map'
                          ? decision.exerciseName || ex.exerciseName
                          : decision?.action === 'create'
                            ? decision.name
                            : ex.exerciseName
                      return (
                        <li key={`${ex.reviewKey}-${eIdx}`} className="py-1.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0 flex items-center gap-1.5">
                              <span className="text-subtle">{eIdx + 1}.</span>
                              {label && <SupersetBadge label={label} />}
                              <span className={`truncate font-medium ${skipped ? 'text-subtle line-through' : 'text-secondary'}`}>
                                {shownName}
                              </span>
                              {reviewed && (
                                <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-medium ${reviewed.className}`}>
                                  {reviewed.text}
                                </span>
                              )}
                            </div>
                            <span className="shrink-0 text-muted tabular-nums">
                              {ex.sets} × {formatTarget(ex.repsMin, ex.repsMax, ex.targetSeconds, language)}
                            </span>
                          </div>
                          {ex.notes && (
                            <p className="mt-0.5 pl-4 whitespace-pre-line text-[11px] text-muted">{ex.notes}</p>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center gap-2 border-t border-line p-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-xl bg-raised px-4 py-2.5 text-xs font-medium text-tertiary hover:bg-strong hover:text-fg transition"
          >
            {t.common.cancel}
          </button>
          <div className="flex-1 flex items-center justify-end gap-2">
            {onSaveAndStartRoutine && parseResult.routines.length === 1 && (
              <button
                type="button"
                onClick={handleSaveAndStart}
                disabled={!canImport}
                className="rounded-xl border border-blue-500/40 bg-blue-950/50 px-3.5 py-2.5 text-xs font-semibold text-blue-300 hover:bg-blue-900/50 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                {isSubmitting ? t.common.saving : t.importModal.saveAndStart}
              </button>
            )}
            <button
              type="button"
              onClick={handleSave}
              disabled={!canImport}
              className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              {isSubmitting
                ? t.importModal.importing
                : parseResult.routines.length > 1
                  ? t.importModal.saveN(parseResult.routines.length)
                  : t.importModal.saveRoutine}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
