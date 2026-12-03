export const trainerLabel = (name: string | null | undefined, email: string | null | undefined) =>
  name || email || 'A trainer'

export const inviteLinkFor = (code: string, origin = window.location.origin) => `${origin}/join/${code}`

/**
 * Athlete view: the badge for a plan/routine a trainer created in the athlete's
 * account, or null when the athlete wrote it themselves (or the author is unknown).
 * Store-free: compares the author with the item's owner.
 */
export function trainerBadgeLabel(item: {
  userId?: string | null
  createdBy?: string | null
  createdByName?: string | null
}): string | null {
  if (!item.createdBy || !item.userId || item.createdBy === item.userId) return null
  return item.createdByName ? `Coach ${item.createdByName}` : 'Coach'
}
