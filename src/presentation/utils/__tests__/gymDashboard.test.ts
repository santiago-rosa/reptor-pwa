import { describe, it, expect } from 'vitest'
import { summarizeGymActivity, GYM_RECENT_LIMIT } from '../gymDashboard'
import type { GymMemberActivity } from '@/domain/entities/Organization'

const now = new Date('2026-12-18T12:00:00Z')
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString()
const member = (userId: string, joined: number, last: number | null, w7 = 0, w30 = 0): GymMemberActivity => ({
  userId, joinedAt: daysAgo(joined), lastWorkoutAt: last === null ? null : daysAgo(last), workouts7d: w7, workouts30d: w30,
})

describe('summarizeGymActivity (P36.7a)', () => {
  it('counts the week and the members training in it', () => {
    const s = summarizeGymActivity([member('a', 60, 1, 3, 9), member('b', 60, 5, 1, 4), member('c', 60, 20, 0, 1)], now)
    expect(s).toMatchObject({ members: 3, workoutsThisWeek: 4, activeThisWeek: 2 })
  })

  it('flags members quiet for 14 days, longest first; a new member with no workouts yet is not quiet', () => {
    const s = summarizeGymActivity(
      [member('recent', 90, 3), member('quiet20', 90, 20), member('never-old', 30, null), member('never-new', 5, null), member('edge', 90, 13)],
      now,
    )
    expect(s.quiet.map((a) => a.userId)).toEqual(['never-old', 'quiet20'])
  })

  it('lists recent activity by latest workout, newest first, capped', () => {
    const many = Array.from({ length: GYM_RECENT_LIMIT + 2 }, (_, i) => member(`m${i}`, 60, i + 1))
    const s = summarizeGymActivity([member('none', 60, null), ...many.reverse()], now)
    expect(s.recent).toHaveLength(GYM_RECENT_LIMIT)
    expect(s.recent[0]?.userId).toBe('m0')
    expect(s.recent.some((a) => a.userId === 'none')).toBe(false)
  })

  it('handles an empty gym', () => {
    expect(summarizeGymActivity([], now)).toEqual({ members: 0, workoutsThisWeek: 0, activeThisWeek: 0, quiet: [], recent: [] })
  })
})
