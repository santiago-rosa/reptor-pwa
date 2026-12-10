import { DICTIONARIES } from '../i18n/dictionaries'
import type { Language } from '../i18n/languages'

export const trainerLabel = (name: string | null | undefined, email: string | null | undefined, language: Language = 'en') =>
  name || email || DICTIONARIES[language].author.aTrainer

export const inviteLinkFor = (code: string, origin = window.location.origin) => `${origin}/join/${code}`

/**
 * Athlete view: the badge for a plan/routine a trainer created in the athlete's
 * account, or null when the athlete wrote it themselves (or the author is unknown).
 * Store-free: compares the author with the item's owner.
 */
export function trainerBadgeLabel(
  item: {
    userId?: string | null
    createdBy?: string | null
    createdByName?: string | null
  },
  language: Language = 'en'
): string | null {
  if (!isAssignedByCoach(item)) return null
  return DICTIONARIES[language].author.coachBadge(item.createdByName)
}

/**
 * Athlete view: a plan/routine one of the athlete's coaches wrote. The coach owns it,
 * so the athlete can start it but not edit, rename, move or delete it (RLS enforces this).
 */
export function isAssignedByCoach(item: { userId?: string | null; createdBy?: string | null }): boolean {
  return !!item.createdBy && !!item.userId && item.createdBy !== item.userId
}
