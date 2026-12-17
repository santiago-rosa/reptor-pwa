import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useT } from '../i18n/useT'
import { useProfileStore } from '../stores/profileStore'
import { useOrganizationStore } from '../stores/organizationStore'
import { TRAINER_HOME, athleteReturnPath, gymHome } from '../utils/modeMemory'

export type AppMode = 'athlete' | 'trainer' | 'gym'

/**
 * The environment switch (P31.2, P36.3): Athlete, Trainer (with Trainer Mode on) and one entry per
 * gym the user is staff of, never one they're only a member of. A compact dropdown, so the title
 * bar keeps room for the app's name. Hidden when Athlete is the only option, so athletes never
 * see it.
 */
export function ModeSwitch({ current, gymId, className = '' }: { current: AppMode; gymId?: string; className?: string }) {
  const t = useT()
  const navigate = useNavigate()
  const isTrainer = useProfileStore((s) => s.profile?.isTrainer ?? false)
  const memberships = useOrganizationStore((s) => s.memberships)
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLElement>(null)

  // The user's gyms, once per app session: they're never persisted
  useEffect(() => {
    if (useOrganizationStore.getState().memberships === null) void useOrganizationStore.getState().fetch()
  }, [])

  // Closes on a tap elsewhere or Escape
  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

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

  const currentLabel = options.find((o) => o.active)?.label ?? options[0]!.label

  return (
    <nav ref={root} aria-label={t.nav.modeSwitch} className={`relative ${className}`}>
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={t.nav.modeSwitchCurrent(currentLabel)}
        onClick={() => setOpen((v) => !v)}
        className="flex max-w-[9rem] items-center gap-1 rounded-full border border-line-strong bg-surface py-1 pl-3 pr-2 text-xs font-semibold text-fg transition-colors hover:bg-raised"
      >
        <span className="truncate">{currentLabel}</span>
        <svg className={`h-3.5 w-3.5 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && (
        <ul className="absolute right-0 z-50 mt-1 min-w-[10rem] max-w-[16rem] overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-lg">
          {options.map(({ key, label, active, to }) => (
            <li key={key}>
              <button
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  setOpen(false)
                  if (!active) navigate(to())
                }}
                className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm transition-colors hover:bg-raised ${
                  active ? 'font-semibold text-fg' : 'text-secondary'
                }`}
              >
                <span className="truncate">{label}</span>
                {active && (
                  <svg className="h-4 w-4 shrink-0 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </nav>
  )
}
