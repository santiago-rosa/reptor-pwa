/**
 * Where a coach was in athlete mode (P31.2), so switching back from Trainer Mode lands there
 * instead of always on Routines. Only the athlete's main pages count (not Profile or an invite
 * link). Kept per browser tab in sessionStorage: it survives a reload, not a new tab, and it's
 * cleared on sign-out (resetUserStores).
 */
const KEY = 'reptor:last-athlete-path'
export const ATHLETE_HOME = '/routines'
export const TRAINER_HOME = '/trainer/clients'
/** A gym's environment opens on its overview (P36.7a; on its members before) */
export const gymHome = (orgId: string): string => `/gyms/${orgId}/overview`

const REMEMBERED = /^\/(routines|history|progress)(\/|$)/

const storage = (): Storage | null => {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage
  } catch {
    return null
  }
}

export function rememberAthletePath(path: string): void {
  if (REMEMBERED.test(path)) storage()?.setItem(KEY, path)
}

/** The athlete page to return to, or Routines */
export function athleteReturnPath(): string {
  const path = storage()?.getItem(KEY)
  return path && REMEMBERED.test(path) ? path : ATHLETE_HOME
}

export function forgetAthletePath(): void {
  storage()?.removeItem(KEY)
}
