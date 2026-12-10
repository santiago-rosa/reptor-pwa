import { useEffect, useRef, useState } from 'react'
import { useDisplayPrefsStore } from '../stores/displayPrefsStore'
import { textSizes } from '../utils/textSize'
import { useLanguage, useT } from '../i18n/useT'

/** "Aa" button in the workout header: pick the workout text size for this device (P21.7). */
export function TextSizeControl() {
  const t = useT()
  const language = useLanguage()
  const size = useDisplayPrefsStore((s) => s.workoutTextSize)
  const setSize = useDisplayPrefsStore((s) => s.setWorkoutTextSize)
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const sizes = textSizes(language)
  const current = sizes.find((s) => s.id === size) ?? sizes[0]

  // Close on a tap outside or Escape. A full-screen overlay wouldn't work here: the header's
  // backdrop-blur makes it the containing block for fixed elements.
  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={t.textSize.label(current?.label ?? '')}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="rounded-lg border border-gray-800 bg-gray-900 px-2.5 py-1.5 text-xs font-semibold text-gray-300 hover:border-gray-600 hover:text-white transition"
      >
        Aa
      </button>
      {open && (
          <div
            role="radiogroup"
            aria-label={t.textSize.group}
            className="absolute right-0 top-full z-40 mt-2 w-44 space-y-1 rounded-xl border border-gray-800 bg-gray-900 p-1.5 shadow-2xl"
          >
            {sizes.map((option) => {
              const selected = option.id === size
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    setSize(option.id)
                    setOpen(false)
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left transition ${
                    selected ? 'bg-blue-950/50 text-white' : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                  }`}
                >
                  <span style={{ fontSize: `${0.875 * option.scale}rem` }}>{option.label}</span>
                  {selected && (
                    <svg className="h-4 w-4 shrink-0 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </button>
              )
            })}
          </div>
      )}
    </div>
  )
}
