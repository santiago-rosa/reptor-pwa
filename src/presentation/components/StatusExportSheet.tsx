import { useState } from 'react'
import type { Plan } from '@/domain/entities/Plan'
import type { Routine } from '@/domain/entities/Routine'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'
import {
  STATUS_EXPORT_PERIODS,
  buildStatusExport,
  statusExportFileName,
  type StatusExportPeriod,
} from '@/domain/usecases/BuildStatusExport'
import { useErrorText, useExerciseName, useT } from '../i18n/useT'
import { downloadTextFile } from '../utils/downloadTextFile'

interface StatusExportSheetProps {
  /** Set when a coach exports a client; absent when athletes export their own */
  clientLabel?: string
  /** The name written in the file; never an email */
  athleteName: string | null | undefined
  plans: Plan[]
  routines: Routine[]
  sessions: WorkoutSession[]
  /** False until everything above has loaded: a half-loaded file would mislead */
  ready: boolean
  error?: string | null
  onRetry?: () => void
  onClose: () => void
}

/** Copy or download a training status as JSON, to paste into an AI chat (P43.1) */
export function StatusExportSheet({
  clientLabel,
  athleteName,
  plans,
  routines,
  sessions,
  ready,
  error,
  onRetry,
  onClose,
}: StatusExportSheetProps) {
  const t = useT()
  const errorOf = useErrorText()
  const exerciseName = useExerciseName()
  const [period, setPeriod] = useState<StatusExportPeriod>('12w')
  const [result, setResult] = useState<'copied' | 'downloaded' | 'copyFailed' | null>(null)

  const build = () => buildStatusExport({ athleteName, plans, routines, sessions, period, exerciseName })

  const copy = async () => {
    setResult(null)
    try {
      // No indentation: chats limit how much text fits
      await navigator.clipboard.writeText(JSON.stringify(build()))
      setResult('copied')
    } catch {
      setResult('copyFailed')
    }
  }

  const download = () => {
    downloadTextFile(statusExportFileName(athleteName), JSON.stringify(build(), null, 2), 'application/json')
    setResult('downloaded')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs">
      <div className="fixed inset-0" aria-hidden="true" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.statusExport.title}
        className="relative z-10 w-full max-w-sm space-y-4 rounded-t-2xl border border-line bg-surface p-5 shadow-xl sm:rounded-2xl"
      >
        <div className="border-b border-line pb-3">
          <h3 className="text-base font-semibold text-fg">{t.statusExport.title}</h3>
          <p className="mt-1 text-xs text-muted">
            {clientLabel ? t.statusExport.bodyFor(clientLabel) : t.statusExport.body}
          </p>
        </div>

        <div role="radiogroup" aria-label={t.statusExport.period} className="flex gap-1 rounded-xl bg-canvas p-1">
          {STATUS_EXPORT_PERIODS.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={period === option}
              onClick={() => {
                setPeriod(option)
                setResult(null)
              }}
              className={`flex-1 rounded-lg px-2 py-2 text-xs transition-colors ${
                period === option ? 'bg-raised font-semibold text-fg' : 'text-muted hover:text-fg'
              }`}
            >
              {t.statusExport.periods[option]}
            </button>
          ))}
        </div>

        {!ready && error ? (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
            <span>{errorOf(error)}</span>
            {onRetry && (
              <button type="button" onClick={onRetry} className="shrink-0 font-semibold">
                {t.common.retry}
              </button>
            )}
          </div>
        ) : (
          <p role="status" className="min-h-4 text-xs text-muted">
            {!ready ? t.statusExport.loading : result ? t.statusExport[result] : ''}
          </p>
        )}

        <div className="space-y-2">
          <button
            type="button"
            disabled={!ready}
            onClick={() => void copy()}
            className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {t.statusExport.copy}
          </button>
          <button
            type="button"
            disabled={!ready}
            onClick={download}
            className="w-full rounded-xl border border-line-strong py-2.5 text-sm font-semibold text-secondary hover:bg-tint/5 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {t.statusExport.download}
          </button>
          <button type="button" onClick={onClose} className="w-full py-2 text-xs font-medium text-muted hover:text-fg">
            {t.common.close}
          </button>
        </div>
      </div>
    </div>
  )
}
