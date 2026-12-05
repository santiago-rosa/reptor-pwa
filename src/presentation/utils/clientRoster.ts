import type { TrainerClient, TrainerClientStatus } from '@/domain/entities/TrainerClient'

export type RosterTab = TrainerClientStatus

export const ROSTER_TABS: { id: RosterTab; label: string }[] = [
  { id: 'active', label: 'Active' },
  { id: 'pending', label: 'Pending Invites' },
  { id: 'archived', label: 'Archived' },
]

/** Best human label for a roster entry. */
export const clientDisplayName = (c: TrainerClient) =>
  c.clientName || c.clientEmail || c.inviteEmail || 'Link invite'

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
export const formatWorkoutCount = (n: number) => `${n} workout${n === 1 ? '' : 's'}`

/** "12,450 kg", rounded; "0 kg" when nothing was lifted */
export const formatVolume = (kg: number) => `${Math.round(kg).toLocaleString()} kg`

/** "Today", "Yesterday", "3 days ago", or a short date. */
export function formatLastWorkout(value: string | Date | null | undefined, now = new Date()): string {
  if (!value) return 'No workouts yet'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'No workouts yet'
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric' })
}
