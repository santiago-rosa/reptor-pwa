import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useT } from '../i18n/useT'
import { useProfileStore } from '../stores/profileStore'
import { useOrganizationStore } from '../stores/organizationStore'
import { TRAINER_HOME, athleteReturnPath, gymHome } from '../utils/modeMemory'

export type AppMode = 'athlete' | 'trainer' | 'gym'

/**
 * Athlete | Trainer | one entry per gym (P31.2, P36.3): the current environment, and the others a
 * tap away. Trainer shows with Trainer Mode on; a gym shows only to its staff (owner, coaches),
 * never to its members. Hidden when Athlete is the only option, so athletes never see it.
 */
export function ModeSwitch({ current, gymId, className = '' }: { current: AppMode; gymId?: string; className?: string }) {
  const t = useT()
  const navigate = useNavigate()
  const isTrainer = useProfileStore((s) => s.profile?.isTrainer ?? false)
  const memberships = useOrganizationStore((s) => s.memberships)

  // The user's gyms, once per app session: they're never persisted
  useEffect(() => {
    if (useOrganizationStore.getState().memberships === null) void useOrganizationStore.getState().fetch()
  }, [])

  const options: { key: string; label: string; active: boolean; to: () => string }[] = [
    { key: 'athlete', label: t.nav.athlete, active: current === 'athlete', to: athleteReturnPath },
  ]
  if (isTrainer) options.push({ key: 'trainer', label: t.nav.trainerBadge, active: current === 'trainer', to: () => TRAINER_HOME })
  for (const m of memberships ?? []) {
    if (m.role === 'member') continue
    const id = m.organization.id
    options.push({ key: `gym:${id}`, label: m.organization.name, active: current === 'gym' && gymId === id, to: () => gymHome(id) })
  }
  if (options.length < 2) return null

  return (
    <nav aria-label={t.nav.modeSwitch} className={`inline-flex max-w-full rounded-full border border-line-strong bg-surface p-0.5 ${className}`}>
      {options.map(({ key, label, active, to }) => (
        <button
          key={key}
          type="button"
          aria-current={active ? 'page' : undefined}
          title={label}
          onClick={() => {
            if (!active) navigate(to())
          }}
          className={`max-w-[7rem] truncate rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
            active ? 'bg-blue-600 text-white' : 'text-muted hover:text-fg'
          }`}
        >
          {label}
        </button>
      ))}
    </nav>
  )
}
