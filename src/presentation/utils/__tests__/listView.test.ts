import { describe, it, expect } from 'vitest'
import { listView } from '../listView'

const base = { hydrated: true, loading: false, lastFetchedAt: 1, error: null, count: 0 }

describe('listView', () => {
  it('shows nothing until the cache has loaded, so no empty state or skeleton flashes', () => {
    expect(listView({ ...base, hydrated: false, count: 3 })).toBe('hidden')
    expect(listView({ ...base, hydrated: false })).toBe('hidden')
  })

  it('shows cached data even while a refresh runs', () => {
    expect(listView({ ...base, loading: true, count: 3 })).toBe('ready')
  })

  it('shows loading only when there is nothing yet', () => {
    expect(listView({ ...base, loading: true })).toBe('loading')
    // Never loaded on this device: not "empty" until the server answers
    expect(listView({ ...base, lastFetchedAt: null })).toBe('loading')
  })

  it('allows the empty state once the server answered, or failed', () => {
    expect(listView(base)).toBe('ready')
    expect(listView({ ...base, lastFetchedAt: null, error: 'Offline' })).toBe('ready')
  })
})
