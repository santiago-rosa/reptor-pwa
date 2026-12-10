import { useState } from 'react'
import { setTypeOf, type SessionSet } from '@/domain/entities/WorkoutSession'
import type { SetUpdateData } from '@/presentation/stores/workoutSessionStore'
import { formatPreviousSetHint } from '@/presentation/utils/previousPerformance'
import { RpePickerModal } from './RpePickerModal'
import { SetTypePickerModal } from './SetTypePickerModal'
import { setTypeOption } from '../utils/setType'
import { selectOnFocus } from '../utils/selectOnFocus'
import { rpeBadgeColor } from '../utils/rpe'
import { SetTimer } from './SetTimer'
import { useLanguage, useT } from '../i18n/useT'

interface SessionSetRowProps {
  set: SessionSet
  previousSet?: SessionSet
  onUpdate: (data: SetUpdateData) => void
  onToggleLogged: () => void
  /** Timed exercise (P27.3): seconds instead of reps, with a countdown */
  timed?: boolean
  /** The exercise's timed target, for the countdown when the set has no seconds yet */
  targetSeconds?: number | null
}

const DEFAULT_TIMER_SECONDS = 30

export function SessionSetRow({ set, previousSet, onUpdate, onToggleLogged, timed = false, targetSeconds }: SessionSetRowProps) {
  const t = useT()
  const language = useLanguage()
  const isLogged = set.isCompleted
  const [showRpePicker, setShowRpePicker] = useState(false)
  const [showTypePicker, setShowTypePicker] = useState(false)
  const setType = setTypeOf(set)
  const typeOption = setTypeOption(setType, language)
  const previousHint = formatPreviousSetHint(previousSet)
  // A suggested value (last time's, or the target) stays muted until typed over or confirmed (P27.4)
  const suggested = Boolean(set.prefilled) && !isLogged
  const idleInputClass = suggested
    ? 'bg-gray-900 border-gray-800 text-gray-500 placeholder-gray-600 focus:border-blue-500 focus:text-white'
    : 'bg-gray-900 border-gray-800 text-white placeholder-gray-600 focus:border-blue-500'

  return (
    <>
      <div
        data-testid={`set-row-${set.setNumber}`}
        data-suggested={suggested || undefined}
        title={suggested ? t.setRow.suggested : undefined}
        className={`p-2 rounded-xl border transition-all ${
          isLogged
            ? 'bg-emerald-950/30 border-emerald-500/50 text-emerald-200'
            : 'bg-gray-950 border-gray-800/80 text-gray-100 hover:border-gray-700'
        }`}
      >
        <div className="grid grid-cols-[28px_1fr_1fr_46px_36px] items-center gap-1.5">
          {/* Set Number, or W / F / D: tap to pick the set type */}
          <button
            type="button"
            aria-label={t.setRow.typeLabel(set.setNumber, typeOption.label)}
            onClick={() => setShowTypePicker(true)}
            className={`h-7 w-full rounded-lg text-center ts-xs font-bold transition ${
              setType === 'normal'
                ? 'text-gray-400 hover:bg-gray-800 hover:text-white'
                : `border ${typeOption.badgeColor} hover:brightness-125`
            }`}
          >
            {typeOption.short || set.setNumber}
          </button>

          {/* Weight Input */}
          <div>
            <input
              type="number"
              {...selectOnFocus}
              min="0"
              step="any"
              placeholder="0 kg"
              aria-label={t.setRow.weight(set.setNumber)}
              value={set.weightKg === 0 ? '' : set.weightKg}
              onChange={(e) => {
                const val = parseFloat(e.target.value)
                onUpdate({ weightKg: isNaN(val) ? 0 : Math.max(0, val) })
              }}
              className={`no-spinner w-full py-1.5 px-1 text-center ts-xs font-semibold rounded-lg border focus:outline-none transition-colors ${
                isLogged
                  ? 'bg-emerald-950/60 border-emerald-600/60 text-emerald-100 focus:border-emerald-400'
                  : idleInputClass
              }`}
            />
          </div>

          {/* Reps Input, or seconds for a timed set */}
          <div>
            {timed ? (
              <input
                type="number"
                {...selectOnFocus}
                min="0"
                step="1"
                inputMode="numeric"
                placeholder="0 s"
                aria-label={t.setRow.seconds(set.setNumber)}
                value={!set.durationSeconds ? '' : set.durationSeconds}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10)
                  onUpdate({ durationSeconds: isNaN(val) ? 0 : Math.max(0, val) })
                }}
                className={`no-spinner w-full py-1.5 px-1 text-center ts-xs font-semibold rounded-lg border focus:outline-none transition-colors ${
                  isLogged
                    ? 'bg-emerald-950/60 border-emerald-600/60 text-emerald-100 focus:border-emerald-400'
                    : idleInputClass
                }`}
              />
            ) : (
              <input
                type="number"
                {...selectOnFocus}
                min="0"
                step="1"
                placeholder="0"
                aria-label={t.setRow.reps(set.setNumber)}
                value={set.reps === 0 ? '' : set.reps}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10)
                  onUpdate({ reps: isNaN(val) ? 0 : Math.max(0, val) })
                }}
                className={`no-spinner w-full py-1.5 px-1 text-center ts-xs font-semibold rounded-lg border focus:outline-none transition-colors ${
                  isLogged
                    ? 'bg-emerald-950/60 border-emerald-600/60 text-emerald-100 focus:border-emerald-400'
                    : idleInputClass
                }`}
              />
            )}
          </div>

          {/* RPE Selector Button */}
          <div>
            <button
              type="button"
              aria-label={t.setRow.rpe(set.setNumber)}
              onClick={() => setShowRpePicker(true)}
              className={`w-full py-1.5 px-1 text-center ts-xs font-semibold rounded-lg border transition ${
                set.rpe != null
                  ? `${rpeBadgeColor(set.rpe)} hover:brightness-125`
                  : isLogged
                  ? 'bg-emerald-950/40 border-emerald-700/40 text-emerald-400/60 hover:text-emerald-200'
                  : 'bg-gray-900 border-gray-800 text-gray-500 hover:border-gray-600 hover:text-gray-300'
              }`}
            >
              {set.rpe != null ? set.rpe : '—'}
            </button>
          </div>

          {/* Logged Check Button */}
          <div className="flex justify-center">
            <button
              type="button"
              aria-label={t.setRow.toggle(set.setNumber)}
              onClick={onToggleLogged}
              className={`h-7 w-7 rounded-lg flex items-center justify-center transition-all ${
                isLogged
                  ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/20 active:scale-95'
                  : 'bg-gray-800 border border-gray-700 text-gray-500 hover:border-gray-500 hover:text-white'
              }`}
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
            </button>
          </div>
        </div>

        {(previousHint || (timed && !isLogged)) && (
          <div className="mt-1 flex items-center justify-between gap-2 pl-[34px]">
            {previousHint ? (
              <span data-testid={`set-hint-${set.setNumber}`} className="ts-2xs text-gray-500">
                {t.setRow.prev(previousHint)}
              </span>
            ) : (
              <span />
            )}
            {timed && !isLogged && (
              <SetTimer
                setNumber={set.setNumber}
                seconds={targetSeconds || set.durationSeconds || DEFAULT_TIMER_SECONDS}
                onDone={(seconds) => onUpdate({ durationSeconds: seconds })}
              />
            )}
          </div>
        )}
      </div>

      <SetTypePickerModal
        isOpen={showTypePicker}
        setNumber={set.setNumber}
        currentType={setType}
        onSelect={(type) => onUpdate({ setType: type })}
        onClose={() => setShowTypePicker(false)}
      />

      <RpePickerModal
        isOpen={showRpePicker}
        setNumber={set.setNumber}
        currentRpe={set.rpe}
        onSelect={(rpe) => onUpdate({ rpe })}
        onClose={() => setShowRpePicker(false)}
      />
    </>
  )
}
