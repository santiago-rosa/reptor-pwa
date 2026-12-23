import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useErrorText, useT } from '../i18n/useT'

interface ConfirmDialogProps {
  title: string
  body: string
  confirmLabel: string
  /** Runs the action; a throw keeps the dialog open with the error */
  onConfirm: () => Promise<void>
  onClose: () => void
}

/**
 * Asks before something hard to undo (P39.3): says what will happen, with a red confirm button.
 * Focus starts on "Go back", and Escape or a tap outside closes it without doing anything.
 */
export function ConfirmDialog({ title, body, confirmLabel, onConfirm, onClose }: ConfirmDialogProps) {
  const t = useT()
  const errorOf = useErrorText()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const backRef = useRef<HTMLButtonElement>(null)
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])

  useEffect(() => {
    backRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const confirm = async () => {
    setError(null)
    setBusy(true)
    try {
      await onConfirm()
    } catch (err) {
      setError(err)
      setBusy(false)
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={() => !busy && onClose()}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-body"
    >
      <div className="w-full max-w-md space-y-4 rounded-t-2xl border border-line bg-surface p-5 shadow-2xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <h2 id="confirm-title" className="text-base font-bold text-fg">
          {title}
        </h2>
        <p id="confirm-body" className="text-sm text-secondary">
          {body}
        </p>
        {error !== null && (
          <p role="alert" className="text-xs text-red-400">
            {errorOf(error)}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button
            ref={backRef}
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-xl border border-line-strong px-4 py-2 text-sm font-semibold text-secondary hover:bg-raised disabled:opacity-50"
          >
            {t.confirmDialog.back}
          </button>
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={busy}
            className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50"
          >
            {busy ? t.confirmDialog.working : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
