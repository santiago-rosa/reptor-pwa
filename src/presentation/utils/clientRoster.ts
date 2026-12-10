import type { TrainerClient, TrainerClientStatus } from '@/domain/entities/TrainerClient'
import { DICTIONARIES } from '../i18n/dictionaries'
import type { Language } from '../i18n/languages'
import { formatDate, formatNumber } from '../i18n/format'

export type RosterTab = TrainerClientStatus

export const rosterTabs = (language: Language = 'en'): { id: RosterTab; label: string }[] =>
  (['active', 'pending', 'archived'] as const).map((id) => ({ id, label: DICTIONARIES[language].roster.tabs[id] }))

export const ROSTER_TABS = rosterTabs('en')

/** Best human label for a roster entry. */
export const clientDisplayName = (c: TrainerClient, language: Language = 'en') =>
  c.clientName || c.clientEmail || c.inviteEmail || DICTIONARIES[language].roster.linkInvite

/** Entries in `tab` whose name or email contains `query` (case-insensitive). */
export function filterRoster(clients: TrainerClient[], tab: RosterTab, query: string): TrainerClient[] {
  const q = query.trim().toLowerCase()
  return clients.filter((c) => {
    if (c.status !== tab) return false
    if (!q) return true
    return [c.clientName, c.clientEmail, c.inviteEmail].some((v) => v?.toLowerCase().includes(q))
  })
}

export function countByStatus(clients: TrainerClient[]): Record<RosterTab, number> {
  const counts: Record<RosterTab, number> = { active: 0, pending: 0, archived: 0 }
  for (const c of clients) counts[c.status] += 1
  return counts
}

/** "1 workout", "3 workouts" (card and Overview share this) */
export const formatWorkoutCount = (n: number, language: Language = 'en') => DICTIONARIES[language].units.workouts(n)

/** "12,450 kg", rounded; "0 kg" when nothing was lifted */
export const formatVolume = (kg: number, language: Language = 'en') => `${formatNumber(Math.round(kg), language)} kg`

/** "Today", "Yesterday", "3 days ago", or a short date. */
export function formatLastWorkout(
  value: string | Date | null | undefined,
  now = new Date(),
  language: Language = 'en'
): string {
  const t = DICTIONARIES[language].roster
  if (!value) return t.noWorkoutsYet
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return t.noWorkoutsYet
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000)
  if (days <= 0) return t.today
  if (days === 1) return t.yesterday
  if (days < 7) return t.daysAgo(days)
  return formatDate(date, language, { month: 'short', day: 'numeric', year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric' })
}
