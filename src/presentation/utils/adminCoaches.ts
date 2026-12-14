import type { AdminCoach } from '@/domain/entities/AdminCoach'
import type { AdminCoachClient } from '@/domain/entities/AdminCoachDetail'
import type { Language } from '../i18n/languages'
import { DICTIONARIES } from '../i18n/dictionaries'
import { formatLastWorkout } from './clientRoster'

/** Admin coaches overview and coach detail (P33.2, P33.3): plain data in, plain data out. */
export type CoachSortKey = 'name' | 'signedUpAt' | 'activeClients' | 'pendingInvites' | 'lastActivityAt'
export type SortDirection = 'asc' | 'desc'

/** Full name, or the email when the name is blank (coaches and clients alike) */
export const coachDisplayName = (c: Pick<AdminCoach, 'fullName' | 'email'>) => c.fullName?.trim() || c.email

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

/** Most recent trainer first; clients who haven't trained yet go last, by name. */
export function sortCoachClients(clients: AdminCoachClient[]): AdminCoachClient[] {
  return [...clients].sort((a, b) => {
    const va = a.lastWorkoutAt ? Date.parse(a.lastWorkoutAt) : null
    const vb = b.lastWorkoutAt ? Date.parse(b.lastWorkoutAt) : null
    if (va !== vb) {
      if (va === null) return 1
      if (vb === null) return -1
      return vb - va
    }
    return coachDisplayName(a).localeCompare(coachDisplayName(b))
  })
}
