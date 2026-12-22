import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { exerciseDemoUrl } from '../utils/exerciseDemo'
import { useT } from '../i18n/useT'

interface ExerciseDemoButtonProps {
  exerciseId: string
  /** The exercise's name as shown, for the button's label and the sheet's title */
  name: string
  className?: string
}

/**
 * A small play button that opens the exercise's demonstration (P26.2). Renders nothing when the
 * exercise has no demo, so callers can drop it in anywhere. The demo is downloaded only on open.
 */
export function ExerciseDemoButton({ exerciseId, name, className = '' }: ExerciseDemoButtonProps) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const src = exerciseDemoUrl(exerciseId)
  if (!src) return null

  return (
    <>
      <button
        type="button"
        aria-label={t.demo.watch(name)}
        onClick={(e) => {
          // Inside a selectable row (the picker), watching mustn't also select the exercise
          e.stopPropagation()
          setOpen(true)
        }}
        onKeyDown={(e) => e.stopPropagation()}
        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-raised text-blue-400 hover:bg-strong hover:text-blue-300 transition ${className}`}
      >
        <svg className="h-3.5 w-3.5 translate-x-px" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z" />
        </svg>
      </button>
      {/* On <body>, so a faded or transformed row (an already-added exercise) can't dim or clip it */}
      {open && createPortal(<ExerciseDemoSheet src={src} name={name} onClose={() => setOpen(false)} />, document.body)}
    </>
  )
}

type LoadState = 'loading' | 'shown' | 'failed'

function ExerciseDemoSheet({ src, name, onClose }: { src: string; name: string; onClose: () => void }) {
  const t = useT()
  const [state, setState] = useState<LoadState>('loading')
  const closeRef = useRef<HTMLButtonElement>(null)
  // A parent re-render (a sync landing mid-workout) passes a new onClose: don't steal focus again
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  // Focus starts on Close, and Escape closes from anywhere (focus may still be on the play button)
  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={(e) => {
        e.stopPropagation()
        onClose()
      }}
      // Keys typed here mustn't reach the row underneath in the React tree (it selects on Enter / Space)
      onKeyDown={(e) => e.stopPropagation()}
      role="dialog"
      aria-modal="true"
      aria-label={t.demo.title(name)}
    >
      <div
        className="w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-line bg-surface p-4 shadow-2xl space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 break-words text-sm font-bold text-fg">{name}</h3>
          <button
            ref={closeRef}
            type="button"
            aria-label={t.demo.close}
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-muted hover:bg-raised hover:text-fg transition"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* The demos are drawn on a dark navy backdrop (ADR 56): the frame matches it in both themes */}
        <div className="relative mx-auto aspect-square w-full max-w-[360px] overflow-hidden rounded-xl bg-[#101523]">
          {state !== 'failed' && (
            <img
              src={src}
              alt={t.demo.alt(name)}
              width={360}
              height={360}
              onLoad={() => setState('shown')}
              onError={() => setState('failed')}
              className={`h-full w-full object-contain transition-opacity ${state === 'shown' ? 'opacity-100' : 'opacity-0'}`}
            />
          )}
          {state === 'loading' && (
            <div className="absolute inset-0 flex items-center justify-center" role="status" aria-label={t.demo.loading}>
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
            </div>
          )}
          {state === 'failed' && (
            <p role="alert" className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-[#cbd2e0]">
              {navigator.onLine ? t.demo.unavailable : t.demo.offline}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
