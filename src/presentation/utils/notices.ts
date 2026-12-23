/**
 * The app's own notices (P40.1): banners it shows by itself, as opposed to state bars like
 * offline/sync or a workout in progress. At most one shows at a time, picked by priority. Pure:
 * callers pass each notice's own rule as a plain input.
 * - 'update': a new version is waiting (ADR 53). Drawn by the global `AppUpdateBar`, so it also
 *   shows on public pages; no dismissal, it goes away once applied.
 * - 'install': the install hint (P22.1), on each mode's home page only (P40.2); its 14-day
 *   "Not now" is in `shouldShowInstallBanner`.
 */
export type NoticeId = 'update' | 'install'

export interface NoticeInputs {
  /** The current route */
  pathname: string
  /** A new version is downloaded and can be applied */
  updateReady: boolean
  /** The install hint's own rule says it's due (installable, not installed, not snoozed…) */
  installDue: boolean
}

/** Highest first */
export const NOTICE_PRIORITY: readonly NoticeId[] = ['update', 'install']

/**
 * Each mode's home page: athlete Routines, trainer Clients, a gym's Overview, admin. Never a
 * workout (`/session`), a form or a detail page, where the hint would be in the way.
 */
export function isHomePath(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  return path === '/routines' || path === '/trainer/clients' || path === '/admin' || /^\/gyms\/[^/]+\/overview$/.test(path)
}

const MAY_SHOW: Record<NoticeId, (i: NoticeInputs) => boolean> = {
  update: (i) => i.updateReady,
  install: (i) => i.installDue && isHomePath(i.pathname),
}

/** The one notice to show, or null. */
export function selectNotice(inputs: NoticeInputs): NoticeId | null {
  return NOTICE_PRIORITY.find((id) => MAY_SHOW[id](inputs)) ?? null
}
