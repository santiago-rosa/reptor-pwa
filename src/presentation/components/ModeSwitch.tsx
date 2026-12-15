import { useNavigate } from 'react-router-dom'
import { useT } from '../i18n/useT'
import { TRAINER_HOME, athleteReturnPath } from '../utils/modeMemory'

export type AppMode = 'athlete' | 'trainer'

/**
 * Athlete | Trainer (P31.2): the current mode, and the other one a tap away. Shown to coaches in
 * both shells. Trainer lands on Clients; Athlete lands back where they were, or on Routines.
 */
export function ModeSwitch({ current, className = '' }: { current: AppMode; className?: string }) {
  const t = useT()
  const navigate = useNavigate()
  const options: { mode: AppMode; label: string; to: () => string }[] = [
    { mode: 'athlete', label: t.nav.athlete, to: athleteReturnPath },
    { mode: 'trainer', label: t.nav.trainerBadge, to: () => TRAINER_HOME },
  ]
  return (
    <nav aria-label={t.nav.modeSwitch} className={`inline-flex rounded-full border border-gray-700 bg-gray-900 p-0.5 ${className}`}>
      {options.map(({ mode, label, to }) => {
        const active = mode === current
        return (
          <button
            key={mode}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => {
              if (!active) navigate(to())
            }}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
              active ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'
            }`}
          >
            {label}
          </button>
        )
      })}
    </nav>
  )
}
