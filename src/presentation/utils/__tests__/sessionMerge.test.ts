import { describe, it, expect } from 'vitest'
import { mergeSessionsWithQueue } from '../sessionMerge'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'

describe('mergeSessionsWithQueue', () => {
  const makeSession = (id: string, startedAt: string, title = id): WorkoutSession => ({
    id,
    title,
    startedAt,
    finishedAt: startedAt,
    exercises: [],
  })

  it('returns original sessions when pending queue is empty', () => {
    const synced = [makeSession('s-1', '2026-11-20T10:00:00Z')]
    expect(mergeSessionsWithQueue(synced, [])).toBe(synced)
  })

  it('merges, deduplicates by id, and sorts newest first', () => {
    const synced = [
      makeSession('s-1', '2026-11-18T10:00:00Z', 'Old'),
      makeSession('s-2', '2026-11-20T10:00:00Z', 'Synced Copy'),
    ]
    const pending = [
      makeSession('s-2', '2026-11-20T10:00:00Z', 'Pending Copy'),
      makeSession('s-3', '2026-11-28T10:00:00Z', 'Newest Offline'),
    ]

    const merged = mergeSessionsWithQueue(synced, pending)
    expect(merged.map((s) => s.id)).toEqual(['s-3', 's-2', 's-1'])
    expect(merged.find((s) => s.id === 's-2')?.title).toBe('Pending Copy')
  })
})
