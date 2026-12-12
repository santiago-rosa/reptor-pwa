import type { AdminCoach } from '@/domain/entities/AdminCoach'
import type { Language } from '../i18n/languages'
import { DICTIONARIES } from '../i18n/dictionaries'
import { formatLastWorkout } from './clientRoster'

/** Admin coaches overview (P33.2): plain data in, plain data out. */
export type CoachSortKey = 'name' | 'signedUpAt' | 'activeClients' | 'pendingInvites' | 'lastActivityAt'
export type SortDirection = 'asc' | 'desc'

export const coachDisplayName = (c: AdminCoach) => c.fullName?.trim() || c.email

/** Coaches whose name or email contains `query` (case-insensitive). */
export function filterCoaches(coaches: AdminCoach[], query: string): AdminCoach[] {
  const q = query.trim().toLowerCase()
  if (!q) return coaches
  return coaches.filter((c) => [c.fullName, c.email].some((v) => v?.toLowerCase().includes(q)))
}

const sortValue = (c: AdminCoach, key: CoachSortKey): string | number | null => {
  switch (key) {
    case 'name':
      return coachDisplayName(c).toLowerCase()
    case 'signedUpAt':
      return Date.parse(c.signedUpAt)
    case 'lastActivityAt':
      return c.lastActivityAt ? Date.parse(c.lastActivityAt) : null
    default:
      return c[key]
  }
}

/** A sorted copy. Coaches with no activity yet always go last; ties fall back to the name. */
export function sortCoaches(coaches: AdminCoach[], key: CoachSortKey, direction: SortDirection): AdminCoach[] {
  const sign = direction === 'asc' ? 1 : -1
  return [...coaches].sort((a, b) => {
    const va = sortValue(a, key)
    const vb = sortValue(b, key)
    if (va !== vb) {
      if (va === null) return 1
      if (vb === null) return -1
      if (typeof va === 'string' && typeof vb === 'string') return sign * va.localeCompare(vb)
      return sign * ((va as number) - (vb as number))
    }
    return coachDisplayName(a).localeCompare(coachDisplayName(b))
  })
}

/** Numbers and dates read best biggest/newest first; names A to Z. */
export const defaultDirection = (key: CoachSortKey): SortDirection => (key === 'name' ? 'asc' : 'desc')

/** "Today", "3 days ago", a short date, or "No activity yet". */
export function formatLastActivity(value: string | null, now = new Date(), language: Language = 'en'): string {
  if (!value) return DICTIONARIES[language].admin.noActivity
  return formatLastWorkout(value, now, language)
}
