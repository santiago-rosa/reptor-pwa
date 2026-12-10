import { useEffect, useRef, useState } from 'react'
import { formatDuration } from '@/domain/entities/WorkoutSession'
import { useT } from '../i18n/useT'

interface SetTimerProps {
  setNumber: number
  /** Seconds to count down from */
  seconds: number
  /** The seconds done: the full time when it runs out, or the time so far when stopped */
  onDone: (seconds: number) => void
}

const TICK_MS = 250

/**
 * A countdown for a timed set (P27.3). It runs on the wall clock, so it stays right when the
 * phone throttles a background tab. When it ends it fills the set's seconds and vibrates where
 * the device can; stopping early fills the time so far. It never marks the set done: the athlete
 * still confirms it, and can always type the seconds instead.
 */
export function SetTimer({ setNumber, seconds, onDone }: SetTimerProps) {
  const t = useT()
  const [endsAt, setEndsAt] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const onDoneRef = useRef(onDone)
  useEffect(() => {
    onDoneRef.current = onDone
  }, [onDone])

  useEffect(() => {
    if (endsAt === null) return
    const id = window.setInterval(() => {
      const t = Date.now()
      if (t >= endsAt) {
        window.clearInterval(id)
        setEndsAt(null)
        onDoneRef.current(seconds)
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate([200, 100, 200])
      } else {
        setNow(t)
      }
    }, TICK_MS)
    return () => window.clearInterval(id)
  }, [endsAt, seconds])

  if (endsAt === null) {
    return (
      <button
        type="button"
        onClick={() => {
          const t = Date.now()
          setNow(t)
          setEndsAt(t + seconds * 1000)
        }}
        disabled={seconds <= 0}
        aria-label={t.timer.start(formatDuration(seconds), setNumber)}
        className="inline-flex items-center gap-1 rounded-lg bg-gray-800/80 px-2 py-1 ts-2xs font-semibold text-blue-400 hover:bg-gray-800 hover:text-blue-300 disabled:opacity-40 transition"
      >
        <svg aria-hidden="true" className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
          <path d="M8 5v14l11-7z" />
        </svg>
        {formatDuration(seconds)}
      </button>
    )
  }

  const remaining = Math.max(0, Math.ceil((endsAt - now) / 1000))
  return (
    <span className="inline-flex items-center gap-2">
      <span role="timer" aria-live="off" aria-label={t.timer.timeLeft(setNumber)} className="ts-xs font-bold tabular-nums text-amber-300">
        {formatDuration(remaining)}
      </span>
      <button
        type="button"
        onClick={() => {
          setEndsAt(null)
          onDone(Math.max(0, seconds - remaining))
        }}
        aria-label={t.timer.stopLabel(setNumber)}
        className="rounded-lg border border-gray-700 bg-gray-800 px-2 py-0.5 ts-2xs font-semibold text-gray-200 hover:bg-gray-700"
      >
        {t.timer.stop}
      </button>
    </span>
  )
}
