/**
 * Remembers a deep link (a coach's `/join/:code`, a gym's `/gym/join/:code` (P36.2) or a coach invite's
 * `/coach/join/:code` (P35.2)) opened while signed out,
 * so the user lands back on it after logging in — including after an OAuth
 * redirect or an email-confirmation link opened in a new tab.
 */
const KEY = 'reptor:postLoginRedirect'
const MAX_AGE_MS = 24 * 60 * 60 * 1000
const ALLOWED = /^\/(?:(?:gym|coach)\/)?join\/[A-Za-z0-9]{1,32}$/

export const isRememberablePath = (path: string) => ALLOWED.test(path)

export function rememberPostLoginRedirect(path: string): void {
  if (!isRememberablePath(path)) return
  try {
    localStorage.setItem(KEY, JSON.stringify({ path, at: Date.now() }))
  } catch {
    // storage unavailable — the user just won't be redirected back
  }
}

export function peekPostLoginRedirect(now = Date.now()): string | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const { path, at } = JSON.parse(raw) as { path?: unknown; at?: unknown }
    if (typeof path !== 'string' || typeof at !== 'number') return null
    if (!isRememberablePath(path) || now - at > MAX_AGE_MS) return null
    return path
  } catch {
    return null
  }
}

export function clearPostLoginRedirect(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // ignore
  }
}
