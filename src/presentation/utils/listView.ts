/**
 * What a cached list page should render (P22.2): nothing until the cache has loaded (so neither a
 * skeleton nor "No routines yet" flashes before cached data appears), the list whenever there is
 * any data, and a loading state only when there is truly nothing yet. A background refresh never
 * changes what's shown.
 */
export type ListView = 'hidden' | 'loading' | 'ready'

export interface ListViewInput {
  hydrated: boolean
  loading: boolean
  /** null: never loaded from the server on this device */
  lastFetchedAt: number | null
  error: string | null
  count: number
}

export function listView({ hydrated, loading, lastFetchedAt, error, count }: ListViewInput): ListView {
  if (!hydrated) return 'hidden'
  if (count > 0) return 'ready'
  // Empty: only claim "nothing here" once the server has answered (or failed)
  if (loading || (lastFetchedAt == null && !error)) return 'loading'
  return 'ready'
}
