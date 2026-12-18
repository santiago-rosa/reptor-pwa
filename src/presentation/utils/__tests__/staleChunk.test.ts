import { describe, it, expect, vi, beforeEach } from 'vitest'
import { isStaleChunkError, reloadOnceForStaleChunk } from '../staleChunk'

beforeEach(() => sessionStorage.clear())

describe('a page left on an old version after a deploy (2026-12-17)', () => {
  it('recognises a missing code file in each browser\'s words', () => {
    expect(isStaleChunkError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/browser-abc.js'))).toBe(true)
    expect(isStaleChunkError(new TypeError('Importing a module script failed.'))).toBe(true)
    expect(isStaleChunkError(new Error('error loading dynamically imported module'))).toBe(true)
    expect(isStaleChunkError(new Error('Cannot read properties of undefined'))).toBe(false)
  })

  it('reloads once, then lets a real failure show instead of looping', () => {
    const reload = vi.fn()
    expect(reloadOnceForStaleChunk(1_000_000, reload)).toBe(true)
    expect(reloadOnceForStaleChunk(1_030_000, reload)).toBe(false)
    expect(reload).toHaveBeenCalledTimes(1)
    expect(reloadOnceForStaleChunk(1_070_000, reload)).toBe(true)
  })
})
