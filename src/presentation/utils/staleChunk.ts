const KEY = 'reptor:stale-chunk-reload'
const PATTERN = /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Failed to fetch dynamically/i

/** After a deploy, a page still running the old version can ask for a code file that's gone */
export const isStaleChunkError = (err: unknown): boolean => PATTERN.test(err instanceof Error ? err.message : String(err))

/**
 * Reloads into the new version once. Returns false if it already tried in the last minute, so a
 * real failure shows the crash screen instead of looping.
 */
export function reloadOnceForStaleChunk(now: number = Date.now(), reload: () => void = () => window.location.reload()): boolean {
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0)
    if (now - last < 60_000) return false
    sessionStorage.setItem(KEY, String(now))
  } catch {
    return false
  }
  reload()
  return true
}
